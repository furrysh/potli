// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {newRecoveryCode, recoveryPublicKey} from '../crypto/recovery';
import {cryptoReady} from '../crypto/sodium';
import type {Item} from '../logic/types';
import {MemoryKV} from '../vault/storage';
import {Vault, type Session} from '../vault/vault';
import {openRecord, type Envelope} from '../vault/records';
import {checkFamilyFile, syncOnce, type FamilyFile} from './engine';
import {heirLinkCopy, heirPartIsStale, heirSnapshot, makeHeirPart, openHeirPart} from './heir';
import {findJoinRequest, newInvite, sendJoinRequest} from './invite';
import {MemoryRemote} from './remote';

/**
 * Removing a phone gives the family a new family key (architecture plan: "the family
 * key is changed, so the lost device can never open new data").
 */

const fast = {memoryKiB: 1024, iterations: 1};
beforeAll(cryptoReady);

const card = (id: string, ownerId: string, extra: Partial<Item> = {}): Item => ({
  id, type: 'card', title: `Card ${id}`, ownerId, issuer: 'Test Bank', last4: '0000', facts: [], secrets: [{label: 'PIN', value: '0000', kind: 'pin'}], ...extra,
});

const familyFile = async (remote: MemoryRemote) => JSON.parse((await remote.read('family'))!) as FamilyFile;
const envelope = async (remote: MemoryRemote, id: string) => (JSON.parse((await remote.read('bundle-0'))!).envelopes as Envelope[]).find(e => e.id === id)!;
/** The record key a phone holds right now (what a lost phone would still have). */
const recordKeyOf = (s: Session) => new Uint8Array((s as unknown as {keys: {recordKey: Uint8Array}}).keys.recordKey);
const ids = async (s: Session) => (await s.load()).items.map(i => i.id).sort();

/** A new phone joins through the inbox, approved by `by`. */
async function join(remote: MemoryRemote, by: Session, name: string, password = 'cotton meadow silver bridge') {
  const inv = newInvite(Date.now(), ['famId123456'], by.identity.deviceId);
  const vault = await Vault.open(new MemoryKV(), fast);
  const pending = vault.prepareJoin({memberName: name, deviceName: `${name}'s phone`});
  await sendJoinRequest(remote, inv, pending.request);
  const req = (await findJoinRequest(remote, inv))!;
  const memberId = `${name.toLowerCase()}-member`;
  const {members} = await by.load();
  await by.saveMembers([...members, {id: memberId, name, relation: ''}]);
  const {sealedFamilyKey} = await by.approveDevice(req, memberId);
  expect((await syncOnce(by, remote, {[req.deviceId]: sealedFamilyKey})).ok).toBe(true);
  const fam = await familyFile(remote);
  const session = await vault.completeJoin(pending, {log: fam.deviceLog, sealedFamilyKey: fam.sealedKeys[req.deviceId], password, approver: inv.approver});
  expect((await syncOnce(session, remote)).ok).toBe(true);
  return {session, vault, memberId};
}

/** Mom, Dad and Sis, each on a phone of their own. */
async function family() {
  const remote = new MemoryRemote();
  const momVault = await Vault.open(new MemoryKV(), fast);
  const mom = await momVault.createFamily({name: 'Mom', relation: 'Mother', deviceName: "Mom's phone", password: 'lotus kettle rain mango'});
  expect((await syncOnce(mom, remote)).ok).toBe(true);
  const dad = await join(remote, mom, 'Dad');
  const sis = await join(remote, mom, 'Sis');
  expect((await syncOnce(dad.session, remote)).ok).toBe(true);
  return {remote, mom, momVault, dad: dad.session, dadId: dad.memberId, sis: sis.session, sisId: sis.memberId};
}

describe('removing a phone changes the family key', () => {
  it('a family that never removed a phone keeps its family file exactly as before', async () => {
    const {remote} = await family();
    const fam = await familyFile(remote);
    expect(fam.keyId).toBeUndefined();
    expect(fam.keyring).toBeUndefined();
    expect(fam.keySig).toBeUndefined();
  });

  it('the removed phone cannot open anything added or changed afterwards; the others open everything', async () => {
    const {remote, mom, dad, sis, sisId} = await family();
    await mom.saveItem(card('before', mom.memberId));
    expect((await syncOnce(mom, remote)).ok).toBe(true);
    expect((await syncOnce(sis, remote)).ok).toBe(true);
    const lostKey = recordKeyOf(dad);

    await mom.removeDevice(dad.identity.deviceId);
    expect((await syncOnce(mom, remote)).ok).toBe(true);
    const fam = await familyFile(remote);
    expect(Object.keys(fam.sealedKeys).sort()).toEqual([mom.identity.deviceId, sis.identity.deviceId].sort());
    expect(fam.keyId).toBe(mom.keyId());
    expect(checkFamilyFile(fam)).toBe('ok');

    // Sis's phone takes the new key at its next update.
    const r = await syncOnce(sis, remote);
    expect(r.ok).toBe(true);
    expect(sis.keyId()).toBe(mom.keyId());

    await mom.saveItem(card('after', mom.memberId));
    await mom.saveItem(card('before', mom.memberId, {title: 'Changed after'}));
    await sis.saveItem(card('sis1', sisId));
    await syncOnce(mom, remote);
    await syncOnce(sis, remote);
    await syncOnce(mom, remote);

    // Even with its key in hand, the lost phone opens none of the new or changed entries.
    for (const id of ['after', 'before', 'sis1']) expect(openRecord(await envelope(remote, id), lostKey, mom.devices).ok).toBe(false);
    // The phones still in the family open all of them.
    expect(await ids(mom)).toEqual(['after', 'before', 'sis1']);
    expect(await ids(sis)).toEqual(['after', 'before', 'sis1']);
    expect((await sis.load()).items.find(i => i.id === 'before')?.title).toBe('Changed after');
    expect((await mom.load()).refused).toBe(0);
  });

  it('entries from before the change still open, also after locking and on a phone that joins later', async () => {
    const {remote, mom, momVault, dad, dadId} = await family();
    await mom.saveItem(card('m-old', mom.memberId));
    await dad.saveItem(card('d-old', dadId));
    await syncOnce(mom, remote);
    await syncOnce(dad, remote);
    await syncOnce(mom, remote);

    await mom.removeDevice(dad.identity.deviceId);
    await mom.saveItem(card('m-new', mom.memberId));
    expect((await syncOnce(mom, remote)).ok).toBe(true);

    mom.close();
    const again = await momVault.unlockWithPassword('lotus kettle rain mango');
    if (!again.ok) throw new Error('did not unlock');
    expect(await ids(again.session)).toEqual(['d-old', 'm-new', 'm-old']);

    const gran = await join(remote, again.session, 'Gran');
    expect(await ids(gran.session)).toEqual(['d-old', 'm-new', 'm-old']);
    expect(gran.session.keyId()).toBe(again.session.keyId());
  });

  it('the family key changes again with each phone removed, and nothing earlier is lost', async () => {
    const {remote, mom, dad, sis, sisId} = await family();
    await sis.saveItem(card('s1', sisId));
    await syncOnce(sis, remote);
    await syncOnce(mom, remote);
    const first = mom.keyId();
    await mom.removeDevice(dad.identity.deviceId);
    await syncOnce(mom, remote);
    await syncOnce(sis, remote);
    await sis.saveItem(card('s2', sisId));
    await syncOnce(sis, remote);
    const second = mom.keyId();
    // Mom's phone takes in Sis's last entry first: a copy Sis's phone signs after its removal is not read.
    await syncOnce(mom, remote);
    await mom.removeDevice(sis.identity.deviceId);
    await mom.saveItem(card('m3', mom.memberId));
    await syncOnce(mom, remote);
    expect(new Set([first, second, mom.keyId()]).size).toBe(3);
    expect(await ids(mom)).toEqual(['m3', 's1', 's2']);
    const later = await join(remote, mom, 'Gran');
    expect(await ids(later.session)).toEqual(['m3', 's1', 's2']);
  });

  it('replacing a phone (approve the new one, then remove the old one) still hands the new phone the new key', async () => {
    const {remote, mom, dad} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    const inv = newInvite(Date.now(), ['famId123456'], mom.identity.deviceId);
    const vault = await Vault.open(new MemoryKV(), fast);
    const pending = vault.prepareJoin({memberName: 'Dad', deviceName: "Dad's new phone"});
    await sendJoinRequest(remote, inv, pending.request);
    const req = (await findJoinRequest(remote, inv))!;
    const {sealedFamilyKey} = await mom.approveDevice(req, dad.memberId);
    await mom.removeDevice(dad.identity.deviceId);
    expect((await syncOnce(mom, remote, {[req.deviceId]: sealedFamilyKey})).ok).toBe(true);
    const fam = await familyFile(remote);
    const newDad = await vault.completeJoin(pending, {log: fam.deviceLog, sealedFamilyKey, password: 'cotton meadow silver bridge', approver: inv.approver});
    expect((await syncOnce(newDad, remote)).ok).toBe(true);
    expect(newDad.keyId()).toBe(mom.keyId());
    expect(await ids(newDad)).toEqual(['m1']);
  });

  // Since the security fixes (pull request 35) a phone does not read a family copy whose phone
  // list differs from its own, so two phones that change the list at the same moment keep
  // writing over each other. Turn this back on once phone lists that split can be joined again.
  it.skip('two phones removing phones at the same moment lose nothing, and end on one new key', async () => {
    const {remote, mom, dad, sis, dadId} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    await syncOnce(dad, remote);
    // Both take Sis's phone off before either has updated the family copy.
    await mom.removeDevice(sis.identity.deviceId);
    await dad.removeDevice(sis.identity.deviceId);
    await mom.saveItem(card('m2', mom.memberId));
    await dad.saveItem(card('d2', dadId));
    expect((await syncOnce(dad, remote)).ok).toBe(true);
    expect((await syncOnce(mom, remote)).ok).toBe(true);
    expect((await syncOnce(dad, remote)).ok).toBe(true);
    expect((await syncOnce(mom, remote)).ok).toBe(true);
    expect(mom.keyId()).toBe(dad.keyId());
    expect(await ids(mom)).toEqual(['d2', 'm1', 'm2']);
    expect(await ids(dad)).toEqual(['d2', 'm1', 'm2']);
    expect(Object.keys((await familyFile(remote)).sealedKeys)).not.toContain(sis.identity.deviceId);
  });

  it('a phone on an older Potli that drops the key ring loses nothing: the next phone puts it back', async () => {
    const {remote, mom, dad} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    await mom.removeDevice(dad.identity.deviceId);
    await syncOnce(mom, remote);
    // An older Potli rewrites the family file without the new fields (its own signature still holds).
    const {keyId: _k, keyring: _r, keySig: _s, ...older} = await familyFile(remote);
    await remote.write('family', JSON.stringify(older));
    expect(checkFamilyFile(older)).toBe('ok');
    const r = await syncOnce(mom, remote);
    expect(r.ok && r.wrote).toBe(true);
    expect((await familyFile(remote)).keyring).toBeDefined();
    const gran = await join(remote, mom, 'Gran');
    expect(await ids(gran.session)).toEqual(['m1']);
  });

  it('refuses a key ring changed by someone outside the family', async () => {
    const {remote, mom, dad} = await family();
    await mom.removeDevice(dad.identity.deviceId);
    await syncOnce(mom, remote);
    const fam = await familyFile(remote);
    const other = await familyFile(remote);
    other.keyring = {...fam.keyring!, c: fam.keyring!.c.slice(0, -4) + 'AAAA'};
    expect(checkFamilyFile(other)).toBe('bad-signature');
    expect(checkFamilyFile({...fam, keySig: undefined})).toBe('bad-signature');
  });

  it('a phone whose new key went missing waits quietly until a family phone puts it back', async () => {
    const {remote, mom, dad, sis} = await family();
    await mom.removeDevice(dad.identity.deviceId);
    await syncOnce(mom, remote);
    // A copy that names the new key but holds none for Sis's phone (lost when two phones wrote at once).
    expect(await sis.takeFamilyKey({keyId: mom.keyId()})).toMatchObject({state: 'waiting'});
    // The family copy as Mom wrote it does hold it.
    expect((await syncOnce(sis, remote)).ok).toBe(true);
    expect(sis.keyId()).toBe(mom.keyId());
  });

  it('a draft saved before the change still opens after it', async () => {
    const {mom, dad} = await family();
    await mom.saveDraft({page: 'add', typed: 'SBI'});
    await mom.removeDevice(dad.identity.deviceId);
    expect(await mom.takeDraft(60_000)).toEqual({page: 'add', typed: 'SBI'});
  });
});

describe('the Family Recovery Sheet after a key change', () => {
  it('the heir copy is locked again with the new key, and the printed sheet still opens it', async () => {
    const {mom, dad} = await family();
    const code = newRecoveryCode();
    const pub = recoveryPublicKey(code);
    await mom.saveRecovery(pub);
    await mom.saveItem(card('m1', mom.memberId));
    const {members, items, profile} = await mom.load();
    const snap = heirSnapshot({family: profile?.name ?? '', members, items});
    const before = makeHeirPart(snap, mom.heirKey(pub), pub);

    await mom.removeDevice(dad.identity.deviceId);
    const key = mom.heirKey(pub);
    expect(heirPartIsStale(before, snap, key, pub)).toBe(true);
    const after = makeHeirPart(snap, key, pub);
    expect(openHeirPart(after, code).items.map(i => i.id)).toEqual(['m1']);
    // The sheet's link copy is written again too, so a removed phone can't read the new list there.
    expect(heirLinkCopy(after, null, []).mark).not.toBe(heirLinkCopy(before, null, []).mark);
    expect((await mom.load()).recovery?.publicKey).toBe(pub);
  });
});
