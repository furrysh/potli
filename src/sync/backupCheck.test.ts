// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import {MemoryKV} from '../vault/storage';
import {Vault} from '../vault/vault';
import {syncOnce} from './engine';
import {MemoryRemote} from './remote';
import {CHECK_EVERY_MS, checkBackupText, checkDue, isStale, STALE_AFTER_MS} from './backupCheck';

const fast = {memoryKiB: 1024, iterations: 1};
beforeAll(cryptoReady);

async function familyCopy() {
  const vault = await Vault.open(new MemoryKV(), fast);
  const mom = await vault.createFamily({name: 'Mom', relation: 'Mother', deviceName: "Mom's phone", password: 'lotus kettle rain mango'});
  await mom.saveItem({id: 'c1', type: 'card', title: 'Test card', ownerId: mom.memberId, issuer: 'Test Bank', last4: '0001', facts: [], secrets: [{label: 'PIN', value: '0000', kind: 'pin'}]});
  const remote = new MemoryRemote();
  expect((await syncOnce(mom, remote)).ok).toBe(true);
  const parts = {family: remote.files.get('family')!, 'bundle-0': remote.files.get('bundle-0')!};
  return {mom, parts, text: JSON.stringify({format: 'potli-copy/2', parts})};
}

describe('backup check', () => {
  it('opens a good second backup, every entry it lists', async () => {
    const {mom, text} = await familyCopy();
    const r = checkBackupText(text, env => mom.canOpen(env));
    expect(r.ok).toBe(true);
    expect(r.ok && r.entries).toBeGreaterThanOrEqual(2); // the family list and the card
  });

  it('finds a copy with an entry missing or changed', async () => {
    const {mom, parts} = await familyCopy();
    const bundle = JSON.parse(parts['bundle-0']) as {envelopes: Array<{box: {c: string}}>};
    bundle.envelopes[0].box.c = bundle.envelopes[0].box.c.slice(0, -4) + 'AAAA';
    const text = JSON.stringify({format: 'potli-copy/2', parts: {...parts, 'bundle-0': JSON.stringify(bundle)}});
    expect(checkBackupText(text, env => mom.canOpen(env))).toEqual({ok: false, problem: 'missing-entries'});
  });

  it('finds a copy this family cannot open', async () => {
    const {text} = await familyCopy();
    const other = await familyCopy();
    expect(checkBackupText(text, env => other.mom.canOpen(env))).toEqual({ok: false, problem: 'cannot-open'});
  });

  it('finds an empty or broken file', () => {
    expect(checkBackupText('', () => true)).toEqual({ok: false, problem: 'empty'});
    expect(checkBackupText(null, () => true)).toEqual({ok: false, problem: 'empty'});
    expect(checkBackupText('not a Potli file', () => true)).toEqual({ok: false, problem: 'unreadable'});
  });

  it('checks once a month, and the next day after a failure', () => {
    const now = 10 ** 12;
    expect(checkDue(null, now)).toBe(true);
    expect(checkDue({at: now - CHECK_EVERY_MS + 1000, ok: true}, now)).toBe(false);
    expect(checkDue({at: now - CHECK_EVERY_MS, ok: true}, now)).toBe(true);
    expect(checkDue({at: now - 25 * 60 * 60_000, ok: false, fails: 1}, now)).toBe(true);
  });

  it('calls a second backup nobody updated for two weeks stale', () => {
    const now = Date.parse('2026-12-25T00:00:00Z');
    const note = (ms: number) => ({file: 'f', deviceId: 'd', by: 'Dad', at: new Date(now - ms).toISOString()});
    expect(isStale(null, now)).toBe(false);
    expect(isStale(note(STALE_AFTER_MS - 1000), now)).toBe(false);
    expect(isStale(note(STALE_AFTER_MS + 1000), now)).toBe(true);
  });
});
