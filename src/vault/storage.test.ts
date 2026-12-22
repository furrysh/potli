import 'fake-indexeddb/auto';
import {afterEach, describe, expect, it} from 'vitest';
import {FIRST_DB, IndexedKV} from './storage';

afterEach(async () => {
  for (const d of await indexedDB.databases()) if (d.name) await new Promise(r => {
    const del = indexedDB.deleteDatabase(d.name!);
    del.onsuccess = del.onerror = del.onblocked = r;
  });
});

describe('IndexedKV.peek', () => {
  // On a computer that has never had Potli, the family switch read the first family while
  // Potli was making it, then deleted the "empty" database under Potli, which reloaded the
  // page, again and again (Google Safe Browsing flag, 20 Dec).
  it('reading a family while Potli opens it for the first time leaves Potli open', async () => {
    const [, kv] = await Promise.all([IndexedKV.peek(FIRST_DB, ['device']), IndexedKV.open(FIRST_DB)]);
    await kv.set('device', {memberName: 'Test'});
    expect(await kv.get('device')).toEqual({memberName: 'Test'});
    expect((await indexedDB.databases()).map(d => d.name)).toContain(FIRST_DB);
    await kv.destroy();
  });

  it('reading a family not made yet does not make it', async () => {
    expect(await IndexedKV.peek('potli-nobody01', ['device'])).toEqual([undefined]);
    expect((await indexedDB.databases()).map(d => d.name)).not.toContain('potli-nobody01');
  });
});
