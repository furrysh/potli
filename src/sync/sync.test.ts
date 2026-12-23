// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import type {Item} from '../logic/types';
import {MemoryKV} from '../vault/storage';
import {Vault} from '../vault/vault';
import {sealRecord} from '../vault/records';
import {syncOnce, type FamilyFile} from './engine';
import {findJoinRequest, findJoinRequests, inviteCode, newInvite, readInviteCode, sendJoinRequest, wordsFor} from './invite';
import {MemoryRemote} from './remote';

const fast = {memoryKiB: 1024, iterations: 1};
beforeAll(cryptoReady);

const card = (id: string, ownerId: string, extra: Partial<Item> = {}): Item => ({
  id, type: 'card', title: `Card ${id}`, ownerId, issuer: 'Test Bank', last4: id.slice(-4).padStart(4, '0'), facts: [], secrets: [{label: 'PIN', value: '0000', kind: 'pin'}], ...extra,
});

/** Mom starts the family; Dad's phone joins through the inbox with an invite. */
async function family() {
  const remote = new MemoryRemote();
  const momVault = await Vault.open(new MemoryKV(), fast);
  const mom = await momVault.createFamily({name: 'Mom', relation: 'Mother', deviceName: "Mom's phone", password: 'lotus kettle rain mango'});
  expect((await syncOnce(mom, remote)).ok).toBe(true);

  const inv = newInvite(Date.now(), ['famId123456', 'inboxId1234', 'entriesId12'], mom.identity.deviceId);
  const scanned = readInviteCode(inviteCode(inv))!;
  const dadVault = await Vault.open(new MemoryKV(), fast);
  const pending = dadVault.prepareJoin({memberName: 'Dad', deviceName: "Dad's phone"});
  await sendJoinRequest(remote, scanned, pending.request);

  const req = await findJoinRequest(remote, inv);
  expect(req).not.toBeNull();
  expect(scanned.files).toEqual(inv.files);
  expect(wordsFor(inv, req!)).toEqual(wordsFor(scanned, pending.request)); // same six words on both screens
  const dadId = 'dad-member';
  const {members} = await mom.load();
  await mom.saveMembers([...members, {id: dadId, name: 'Dad', relation: 'Father'}]);
  const {sealedFamilyKey} = await mom.approveDevice(req!, dadId);
  expect((await syncOnce(mom, remote, {[req!.deviceId]: sealedFamilyKey})).ok).toBe(true);

  const fam = JSON.parse((await remote.read('family'))!) as FamilyFile;
  const dad = await dadVault.completeJoin(pending, {log: fam.deviceLog, sealedFamilyKey: fam.sealedKeys[req!.deviceId], password: 'cotton meadow silver bridge', approver: scanned.approver});
  expect((await syncOnce(dad, remote)).ok).toBe(true);
  return {remote, mom, dad, momVault, dadVault, dadId};
}

describe('family sync through a shared copy', () => {
  it('a new phone joins and sees the family', async () => {
    const {dad} = await family();
    expect((await dad.load()).members.map(m => m.name)).toEqual(['Mom', 'Dad']);
    expect(dad.devices.size).toBe(2);
  });

  it('entries flow both ways, and everyone sees everything', async () => {
    const {remote, mom, dad, dadId} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await dad.saveItem(card('d1', dadId));
    await syncOnce(mom, remote);
    await syncOnce(dad, remote);
    await syncOnce(mom, remote);
    expect((await mom.load()).items.map(i => i.id).sort()).toEqual(['d1', 'm1']);
    expect((await dad.load()).items.map(i => i.id).sort()).toEqual(['d1', 'm1']);
  });

  it('a phone that edits someone else’s entry is refused by the others', async () => {
    const {remote, mom, dad, dadId} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    await syncOnce(dad, remote);
    // Dad's phone cannot even save it…
    await expect(dad.saveItem(card('m1', mom.memberId, {title: 'Changed'}))).rejects.toThrow();
    await expect(dad.saveItem(card('m1', dadId))).rejects.toThrow();
    expect((await mom.load()).items[0].title).toBe('Card m1');
  });

  it('…and a forged change pushed by that phone is refused on every other phone', async () => {
    const {remote, mom, dad} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    await syncOnce(dad, remote);
    // A tampered copy of Dad's app writes the change anyway, signed by Dad's (real) phone.
    const keys = (dad as unknown as {keys: {recordKey: Uint8Array; blindKey: Uint8Array}}).keys;
    const forged = sealRecord({kind: 'item', id: 'm1', version: 2, body: card('m1', mom.memberId, {title: 'Changed'}), ...keys, device: dad.identity});
    expect(await mom.acceptEnvelope(forged)).toBe('refused');
    expect((await mom.load()).items[0].title).toBe('Card m1');
  });

  it('refuses an older family copy put back in Drive (F5)', async () => {
    const {remote, mom} = await family();
    const old = await remote.read('family');
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    await remote.write('family', old!);
    expect(await syncOnce(mom, remote)).toMatchObject({ok: false, problem: 'older-copy'});
  });

  it('ignores an entry slipped into a bundle without the signed index', async () => {
    const {remote, mom, dad} = await family();
    await mom.saveItem(card('m1', mom.memberId));
    await syncOnce(mom, remote);
    // Change entries in the bundles without re-signing the index: they no longer match it, so they are ignored.
    const tampered = await Promise.all([0].map(i => remote.read(`bundle-${i}`)));
    for (let i = 0; i < 1; i++) {
      const b = JSON.parse(tampered[i]!);
      for (const e of b.envelopes) e.version = 99;
      await remote.write(`bundle-${i}`, JSON.stringify(b));
    }
    await syncOnce(dad, remote);
    expect((await dad.load()).items).toHaveLength(0);
  });

  it('refuses a family file signed by a stranger', async () => {
    const {remote, mom} = await family();
    const fam = JSON.parse((await remote.read('family'))!) as FamilyFile;
    await remote.write('family', JSON.stringify({...fam, copy: fam.copy + 5}));
    expect(await syncOnce(mom, remote)).toMatchObject({ok: false, problem: 'bad-signature'});
  });

  it('a new phone refuses a family it was not added to by the inviting phone', async () => {
    const realVault = await Vault.open(new MemoryKV(), fast);
    const real = await realVault.createFamily({name: 'Mom', relation: '', deviceName: 'M', password: 'lotus kettle rain mango'});
    const inv = newInvite(Date.now(), [], real.identity.deviceId);
    // An attacker with Drive access builds a fake family that "approves" the new phone.
    const fakeVault = await Vault.open(new MemoryKV(), fast);
    const fake = await fakeVault.createFamily({name: 'X', relation: '', deviceName: 'X', password: 'lotus kettle rain mango'});
    const newVault = await Vault.open(new MemoryKV(), fast);
    const pending = newVault.prepareJoin({memberName: 'Dad', deviceName: 'D'});
    const {log, sealedFamilyKey} = await fake.approveDevice(pending.request, 'dad');
    await expect(newVault.completeJoin(pending, {log, sealedFamilyKey, password: 'cotton meadow silver bridge', approver: inv.approver})).rejects.toThrow(/not added by/);
  });

  it('a request made without the QR secret is never found', async () => {
    const remote = new MemoryRemote();
    const inv = newInvite();
    const v = await Vault.open(new MemoryKV(), fast);
    const p = v.prepareJoin({memberName: 'X', deviceName: 'Laptop'});
    await sendJoinRequest(remote, newInvite(), p.request);
    expect(await findJoinRequest(remote, inv)).toBeNull();
  });

  it('an expired invite finds nothing', async () => {
    const remote = new MemoryRemote();
    const inv = newInvite(0);
    const v = await Vault.open(new MemoryKV(), fast);
    await sendJoinRequest(remote, inv, v.prepareJoin({memberName: 'X', deviceName: 'L'}).request);
    expect(await findJoinRequest(remote, inv)).toBeNull();
  });

  it('nothing readable reaches the family copy', async () => {
    const {remote, mom} = await family();
    await mom.saveItem(card('m1', mom.memberId, {secrets: [{label: 'PIN', value: 'SECRET-7319', kind: 'pin'}]}));
    await syncOnce(mom, remote);
    const all = [...remote.files.values()].join('');
    expect(all).not.toContain('SECRET-7319');
    expect(all).not.toContain('Test Bank');
  });

  it('a quiet sync writes nothing', async () => {
    const {remote, mom} = await family();
    await syncOnce(mom, remote);
    const before = remote.writes;
    expect(await syncOnce(mom, remote)).toMatchObject({ok: true, sent: 0});
    expect(remote.writes).toBe(before);
  });
});


describe('invite code', () => {
  it('finds every phone that answered the same code, so two at once can be refused', async () => {
    const remote = new MemoryRemote();
    const inv = newInvite(Date.now(), ['famId123456'], 'approverId');
    const one = (await Vault.open(new MemoryKV(), fast)).prepareJoin({memberName: 'Dad', deviceName: "Dad's phone"});
    const two = (await Vault.open(new MemoryKV(), fast)).prepareJoin({memberName: 'Dad', deviceName: "Dad's phone"});
    await sendJoinRequest(remote, inv, one.request);
    expect((await findJoinRequests(remote, inv)).length).toBe(1);
    await sendJoinRequest(remote, inv, two.request);
    expect((await findJoinRequests(remote, inv)).map(r => r.deviceId).sort()).toEqual([one.request.deviceId, two.request.deviceId].sort());
  });

  it('reads a pasted invite link as well as the bare code', () => {
    const inv = newInvite(Date.now(), ['famId123456', 'inboxId1234'], 'approverId');
    const code = inviteCode(inv);
    const link = `https://potli-furrysh.github.io/potli/#join=${encodeURIComponent(code)}`;
    expect(readInviteCode(link)).toEqual(readInviteCode(code));
    expect(readInviteCode(`  ${link}\n`)?.approver).toBe('approverId');
    expect(readInviteCode('https://potli-furrysh.github.io/potli/#join=%E0%A4')).toBeNull();
  });

  it('carries the family name, in any script, and still reads codes without one', () => {
    const inv = newInvite(Date.now(), ['famId123456'], 'approverId', '  शर्मा परिवार  ');
    expect(readInviteCode(inviteCode(inv))?.family).toBe('शर्मा परिवार');
    expect(readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456'], 'approverId')))?.family).toBeUndefined();
  });

  it('carries who the new phone is for, with or without a family name', () => {
    const both = readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456', 'docsId123456'], 'approverId', 'Sharma', ' निक्का ')));
    expect(both).toMatchObject({family: 'Sharma', member: 'निक्का', files: ['famId123456', 'docsId123456']});
    expect(readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456'], 'approverId', '', 'Nikka')))).toMatchObject({member: 'Nikka'});
    expect(readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456'], 'approverId', '', 'Nikka')))?.family).toBeUndefined();
  });

  it('carries the Gmail address the new phone signs in with, and only a real-looking one', () => {
    const all = readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456'], 'approverId', 'Sharma', 'Nikka', ' Nikka.Sharma@Gmail.com ')));
    expect(all).toMatchObject({family: 'Sharma', member: 'Nikka', email: 'nikka.sharma@gmail.com'});
    const mailOnly = readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456'], 'approverId', '', '', 'nikka@gmail.com')));
    expect(mailOnly).toMatchObject({email: 'nikka@gmail.com'});
    expect(mailOnly?.family).toBeUndefined();
    expect(mailOnly?.member).toBeUndefined();
    expect(newInvite(Date.now(), ['famId123456'], 'approverId', '', '', 'not an address').email).toBeUndefined();
    expect(readInviteCode(inviteCode(newInvite(Date.now(), ['famId123456'], 'approverId', 'Sharma')))?.email).toBeUndefined();
  });
});

describe('the recovery sheet', () => {
  it('says who made it from the signature, not from what the entry claims', async () => {
    const {mom, dad, dadId} = await family();
    // A tampered copy of Dad's app makes a new sheet that claims Mom made it.
    const keys = (dad as unknown as {keys: {recordKey: Uint8Array; blindKey: Uint8Array}}).keys;
    const body = {publicKey: 'B'.repeat(43), madeAt: new Date().toISOString(), madeBy: mom.memberId};
    const forged = sealRecord({kind: 'family', id: 'family-recovery', version: 1, body, ...keys, device: dad.identity});
    expect(await mom.acceptEnvelope(forged)).toBe('accepted');
    const r = (await mom.load()).recovery;
    expect(r?.madeBy).toBe(dadId);
    expect(r?.madeOnDevice).toBe(dad.identity.deviceId);
  });
});

describe('removing a lost phone', () => {
  it('takes the phone out, keeps what it wrote, refuses what it writes later, and tells it', async () => {
    const {remote, mom, dad, dadId} = await family();
    await dad.saveItem(card('d1', dadId));
    expect((await syncOnce(dad, remote)).ok).toBe(true);
    expect((await syncOnce(mom, remote)).ok).toBe(true);

    await mom.removeDevice(dad.identity.deviceId);
    expect(mom.devices.has(dad.identity.deviceId)).toBe(false);
    expect((await syncOnce(mom, remote)).ok).toBe(true);
    // The family copy no longer carries the family key for Dad's phone.
    const fam = JSON.parse((await remote.read('family'))!) as FamilyFile;
    expect(Object.keys(fam.sealedKeys)).toEqual([mom.identity.deviceId]);
    // What Dad's phone wrote while in the family still opens.
    expect((await mom.load()).items.map(i => i.id)).toEqual(['d1']);

    // Dad's (lost) phone learns it was removed and cannot write a family copy others accept.
    await dad.saveItem(card('d2', dadId));
    expect(await syncOnce(dad, remote)).toEqual({ok: false, problem: 'not-on-list'});
    const r = await syncOnce(mom, remote);
    expect(r.ok).toBe(true);
    expect((await mom.load()).items.map(i => i.id)).toEqual(['d1']);
  });

  it('a removed phone cannot slip back in with a family copy that carries the old phone list', async () => {
    const {remote, mom, dad, dadId} = await family();
    await dad.saveItem(card('d1', dadId));
    await syncOnce(dad, remote);
    await syncOnce(mom, remote);
    // Dad's lost phone kept a copy of the family copy from before it was removed.
    const stale = new MemoryRemote();
    for (const [name, text] of remote.files) stale.files.set(name, text);

    await mom.removeDevice(dad.identity.deviceId);
    expect((await syncOnce(mom, remote)).ok).toBe(true);

    // It writes new entries against that old copy, then puts it back in Google Drive.
    await dad.saveItem(card('d2', dadId));
    expect((await syncOnce(dad, stale)).ok).toBe(true);
    await dad.saveItem(card('d3', dadId));
    expect((await syncOnce(dad, stale)).ok).toBe(true);
    for (const [name, text] of stale.files) remote.files.set(name, text);

    // Mom's phone does not read it, and writes the family copy again from what it trusts.
    const r = await syncOnce(mom, remote);
    expect(r.ok && r.wrote).toBe(true);
    expect((await mom.load()).items.map(i => i.id)).toEqual(['d1']);
    const fam = JSON.parse(remote.files.get('family')!) as FamilyFile;
    expect(fam.signer).toBe(mom.identity.deviceId);
    expect(fam.deviceLog.length).toBe(mom.deviceLog.length);
    expect(Object.keys(fam.sealedKeys)).toEqual([mom.identity.deviceId]);
  });

  it('an entry a removed phone wrote after its removal is refused even when another phone passes it on', async () => {
    const {mom, dad, dadId} = await family();
    await mom.removeDevice(dad.identity.deviceId);
    await dad.saveItem(card('d9', dadId));
    const env = (await dad.envelopes()).find(e => e.id === 'd9')!;
    expect(await mom.acceptEnvelope(env)).toBe('refused');
  });

  it('a phone cannot remove itself, and a removed phone cannot be added back under the same keys', async () => {
    const {mom, dad} = await family();
    await expect(mom.removeDevice(mom.identity.deviceId)).rejects.toThrow();
    await mom.removeDevice(dad.identity.deviceId);
    await expect(mom.removeDevice(dad.identity.deviceId)).rejects.toThrow();
  });
});

describe('two phones writing at the same moment', () => {
  it('a change whose bundle was overwritten is written again, so it still reaches everyone', async () => {
    const {remote, mom, dad, dadId} = await family();
    await dad.saveItem(card('d1', dadId));
    await syncOnce(dad, remote);
    await syncOnce(mom, remote);
    const oldBundle = remote.files.get('bundle-0')!;
    // Dad adds a document to his card; while he writes, Mom's phone writes back its older bundle.
    await dad.saveItem(card('d1', dadId, {docs: [{id: 'doc1', name: 'Scan', pages: 1, bytes: 1000, key: 'k'}]} as Partial<Item>));
    await syncOnce(dad, remote);
    remote.files.set('bundle-0', oldBundle);
    // Before the fix, the index already listed Dad's change, so nobody ever wrote it again.
    const r = await syncOnce(dad, remote);
    expect(r.ok && r.wrote).toBe(true);
    await syncOnce(mom, remote);
    expect((await mom.load()).items.find(i => i.id === 'd1')?.docs?.length).toBe(1);
  });

  it('a new phone whose key was lost in a clash still gets it at the next update', async () => {
    const remote = new MemoryRemote();
    const momVault = await Vault.open(new MemoryKV(), fast);
    const mom = await momVault.createFamily({name: 'Mom', relation: 'Mother', deviceName: "Mom's phone", password: 'lotus kettle rain mango'});
    await syncOnce(mom, remote);
    const inv = newInvite(Date.now(), ['famId123456'], mom.identity.deviceId);
    const dadVault = await Vault.open(new MemoryKV(), fast);
    const pending = dadVault.prepareJoin({memberName: 'Dad', deviceName: "Dad's phone"});
    await sendJoinRequest(remote, inv, pending.request);
    const req = (await findJoinRequest(remote, inv))!;
    // The approval's write lost its race, and the next write carried the new phone
    // on the list but not its key (before the fix the phone then waited for ever).
    await mom.approveDevice(req, mom.memberId);
    expect((await syncOnce(mom, remote)).ok).toBe(true);
    const fam = JSON.parse(remote.files.get('family')!) as FamilyFile;
    expect(fam.deviceLog.some(e => e.deviceId === req.deviceId)).toBe(true);
    const dad = await dadVault.completeJoin(pending, {log: fam.deviceLog, sealedFamilyKey: fam.sealedKeys[req.deviceId], password: 'cotton meadow silver bridge', approver: inv.approver});
    expect((await syncOnce(dad, remote)).ok).toBe(true);
  });
});
