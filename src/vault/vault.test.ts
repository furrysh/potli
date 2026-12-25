// @vitest-environment node
import {beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import {deviceIdentity, newSecret} from '../crypto/keys';
import type {Item} from '../logic/types';
import {sealRecord} from './records';
import {MemoryKV} from './storage';
import {Vault} from './vault';

const PW = 'lotus kettle rain mango';
const fast = {memoryKiB: 1024, iterations: 1};
let kv: MemoryKV;
let vault: Vault;

beforeAll(cryptoReady);
beforeEach(async () => {
  kv = new MemoryKV();
  vault = await Vault.open(kv, fast);
});

const card = (ownerId: string, extra: Partial<Item> = {}): Item => ({
  id: 'c1', type: 'card', title: 'Test card', ownerId, issuer: 'Test Bank', last4: '0000',
  facts: [['Ends with', '0000']], secrets: [{label: 'PIN', value: '0000', kind: 'pin'}], ...extra,
});

async function newFamily() {
  return vault.createFamily({name: 'Asha', relation: 'Mother', deviceName: "Asha's phone", password: PW});
}

describe('Vault', () => {
  it('knows who added or last changed each entry, from its signature', async () => {
    const s = await newFamily();
    await s.saveItem(card(s.memberId));
    let r = await s.load();
    expect(r.changes.c1).toMatchObject({by: s.memberId, isFirst: true});
    expect(Number.isNaN(Date.parse(r.changes.c1.at))).toBe(false);
    await s.saveItem(card(s.memberId, {title: 'Renamed card'}));
    r = await s.load();
    expect(r.changes.c1).toMatchObject({by: s.memberId, isFirst: false});
  });

  it('starts new, then locked after the family is made', async () => {
    expect(await vault.state()).toBe('new');
    const s = await newFamily();
    expect(await vault.state()).toBe('locked');
    expect(await vault.memberName()).toBe('Asha');
    const {members} = await s.load();
    expect(members).toEqual([{id: s.memberId, name: 'Asha', relation: 'Mother'}]);
  });

  it('keeps the family name and photo locked, and drops anything that is not a small picture', async () => {
    const s = await newFamily();
    expect((await s.load()).profile).toBeNull();
    await s.saveProfile({name: '  Sharma family ', photo: 'data:image/jpeg;base64,QUJD'});
    expect((await s.load()).profile).toEqual({name: 'Sharma family', photo: 'data:image/jpeg;base64,QUJD'});
    await s.saveProfile({name: 'Sharma family', photo: 'javascript:alert(1)'});
    expect((await s.load()).profile).toEqual({name: 'Sharma family'});
    const everything = JSON.stringify(await Promise.all((await kv.keys('')).map(k => kv.get(k))));
    expect(everything).not.toContain('Sharma');
  });

  it('keeps the family’s home language with its name, and only a short code', async () => {
    const s = await newFamily();
    await s.saveProfile({name: 'Sharma family', language: 'mr'});
    expect((await s.load()).profile).toEqual({name: 'Sharma family', language: 'mr'});
    await s.saveProfile({name: 'Sharma family', language: 'not a language'});
    expect((await s.load()).profile).toEqual({name: 'Sharma family'});
    await s.saveProfile({name: '', language: 'ta'});
    expect((await s.load()).profile).toEqual({name: '', language: 'ta'});
  });

  it('keeps the recovery sheet’s lock, and refuses anything that is not one', async () => {
    const s = await newFamily();
    expect((await s.load()).recovery).toBeNull();
    const lock = 'A'.repeat(43);
    await s.saveRecovery(lock, undefined, new Date('2026-12-14T10:00:00Z'));
    expect((await s.load()).recovery).toEqual({publicKey: lock, madeAt: '2026-12-14T10:00:00.000Z', madeBy: s.memberId, madeOnDevice: s.identity.deviceId});
    await expect(s.saveRecovery('not a lock')).rejects.toThrow();
    expect((await s.load()).recovery?.publicKey).toBe(lock);
    const a = s.heirKey(lock);
    const b = s.heirKey(lock);
    expect([...a]).toEqual([...b]);
  });

  it('keeps the sheet’s link file, and drops one that is not a Drive id', async () => {
    const s = await newFamily();
    const lock = 'B'.repeat(43);
    await s.saveRecovery(lock, '1AbCdEfGhIjKlMnOpQrStUvWxYz_-123');
    expect((await s.load()).recovery?.file).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz_-123');
    await s.saveRecovery(lock, 'not/a drive id');
    expect((await s.load()).recovery?.file).toBeUndefined();
  });

  it('stores nothing readable on the device', async () => {
    const s = await newFamily();
    await s.saveItem(card(s.memberId, {secrets: [{label: 'PIN', value: 'SECRET-PIN-7319', kind: 'pin'}]}));
    const everything = JSON.stringify(await Promise.all((await kv.keys('')).map(k => kv.get(k))));
    expect(everything).not.toContain('SECRET-PIN-7319');
    expect(everything).not.toContain('Test Bank');
    expect(everything).not.toContain(PW);
  });

  it('keeps what was being typed locked, for a short while, once', async () => {
    const s = await newFamily();
    await s.saveDraft({stack: ['add'], typed: {pin: 'DRAFT-PIN-5521'}}, 1000);
    const everything = JSON.stringify(await Promise.all((await kv.keys('')).map(k => kv.get(k))));
    expect(everything).not.toContain('DRAFT-PIN-5521');
    expect(await s.takeDraft(60_000, 2000)).toEqual({stack: ['add'], typed: {pin: 'DRAFT-PIN-5521'}});
    expect(await s.takeDraft(60_000, 2000)).toBeNull(); // used up
    await s.saveDraft({x: 1}, 1000);
    expect(await s.takeDraft(60_000, 1000 + 61_000)).toBeNull(); // too old
  });

  it('opens again with the right password and shows saved entries', async () => {
    const s = await newFamily();
    await s.saveItem(card(s.memberId));
    s.close();
    const r = await vault.unlockWithPassword('  Lotus Kettle Rain Mango ');
    expect(r.ok).toBe(true);
    if (r.ok) expect((await r.session.load()).items.map(i => i.title)).toEqual(['Test card']);
  });

  it('warns, then erases after 3 wrong passwords once a safe copy exists; a right one resets the count', async () => {
    (await newFamily()).close();
    await vault.markSafeCopy(true);
    expect(await vault.unlockWithPassword('wrong one')).toEqual({ok: false, wrong: 1, erased: false});
    expect((await vault.unlockWithPassword(PW)).ok).toBe(true);
    expect(await vault.wrongPasswords()).toBe(0);
    await vault.unlockWithPassword('wrong one');
    expect(await vault.unlockWithPassword('wrong two')).toEqual({ok: false, wrong: 2, erased: false});
    expect(await vault.unlockWithPassword('wrong three')).toEqual({ok: false, wrong: 3, erased: true});
    expect(await vault.state()).toBe('new');
    expect(await kv.keys('')).toEqual([]);
  });

  it('counts a wrong try even if the app is closed during the check', async () => {
    (await newFamily()).close();
    await vault.markSafeCopy(true);
    await kv.set('wrongPasswords', 2); // as if two tries were made, then the app was killed
    expect(await vault.unlockWithPassword('wrong')).toMatchObject({erased: true});
  });

  it('with no safe copy yet, waits longer after each wrong password instead of erasing', async () => {
    (await newFamily()).close();
    const at = 1_000_000;
    expect(await vault.hasSafeCopy()).toBe(false);
    await vault.unlockWithPassword('wrong one', at);
    await vault.unlockWithPassword('wrong two', at);
    expect(await vault.unlockWithPassword('wrong three', at)).toEqual({ok: false, wrong: 3, erased: false, waitUntil: at + 60_000});
    expect(await vault.state()).toBe('locked');
    // While waiting, even the right password is not checked, and nothing is counted.
    expect(await vault.unlockWithPassword(PW, at + 30_000)).toEqual({ok: false, wrong: 3, erased: false, waitUntil: at + 60_000});
    expect(await vault.unlockWithPassword('wrong four', at + 61_000)).toEqual({ok: false, wrong: 4, erased: false, waitUntil: at + 61_000 + 10 * 60_000});
    const later = at + 61_000 + 10 * 60_000;
    expect((await vault.unlockWithPassword(PW, later)).ok).toBe(true);
    expect(await vault.wrongPasswords()).toBe(0);
    expect(await vault.waitUntil()).toBe(0);
  });

  it('remembers whether a safe copy exists, and forgets it when the copy is gone', async () => {
    (await newFamily()).close();
    await vault.markSafeCopy(true);
    expect(await vault.hasSafeCopy()).toBe(true);
    await vault.markSafeCopy(false);
    expect(await vault.hasSafeCopy()).toBe(false);
  });

  it('refuses a change by someone who is not the owner or caretaker', async () => {
    const s = await newFamily();
    await expect(s.saveItem(card('someone-else'))).rejects.toThrow(/owner or caretaker/);
    await s.saveItem(card(s.memberId));
    // Handing it to someone else is allowed for the owner; after that the old owner cannot change it back.
    await s.saveItem(card('dad'));
    await expect(s.saveItem(card(s.memberId))).rejects.toThrow();
  });

  it('lets anyone bin a copy saved twice, but not the last one', async () => {
    const s = await newFamily();
    // Dad's card saved twice by Dad (handed over by the owner, so this phone may not change it).
    await s.saveItem(card(s.memberId));
    await s.saveItem(card('dad'));
    await s.saveItem(card(s.memberId, {id: 'c2'}));
    await s.saveItem(card('dad', {id: 'c2'}));
    await s.saveItem(card('dad', {id: 'c2', inBin: true}));
    await expect(s.saveItem(card('dad', {inBin: true}))).rejects.toThrow(/owner or caretaker/);
  });

  it('caretakers can look after a managed member’s entries', async () => {
    const s = await newFamily();
    await s.saveItem(card('grandpa', {caretakerId: s.memberId}));
    await s.saveItem(card('grandpa', {caretakerId: s.memberId, title: 'Renamed'}));
    expect((await s.load()).items[0].title).toBe('Renamed');
  });

  it('refuses entries signed by a device that is not in the family list', async () => {
    const s = await newFamily();
    const stranger = deviceIdentity(newSecret());
    // A stranger who somehow had the family key still cannot get an entry accepted.
    const env = sealRecord({kind: 'item', id: 'x1', version: 1, body: card(s.memberId, {id: 'x1'}), recordKey: new Uint8Array(32), blindKey: new Uint8Array(32), device: stranger});
    await kv.set('rec:x1', env);
    const r = await s.load();
    expect(r.refused).toBe(1);
    expect(r.items).toHaveLength(0);
  });

  it('refuses a tampered entry', async () => {
    const s = await newFamily();
    await s.saveItem(card(s.memberId));
    const env = (await kv.get<Record<string, unknown>>('rec:c1'))!;
    await kv.set('rec:c1', {...env, version: 7});
    expect((await s.load()).refused).toBe(1);
  });

  it('cannot be used after locking', async () => {
    const s = await newFamily();
    s.close();
    await expect(s.load()).rejects.toThrow(/locked/);
  });
});
