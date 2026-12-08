// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import {MemoryKV} from '../vault/storage';
import {Vault} from '../vault/vault';
import {lockDoc, unlockDoc} from './lock';
import {fetchDoc, makeShelves, mergeShelves, sendDocs, type ShelfStore} from './shelves';

beforeAll(cryptoReady);
const page = 'data:image/jpeg;base64,QUJDRA==';

class MemoryShelves implements ShelfStore {
  files = new Map<string, string>();
  n = 0;
  async create(_name: string, text: string) {
    const id = `shelf${String(++this.n).padStart(8, '0')}`;
    this.files.set(id, text);
    return id;
  }
  async read(id: string) {
    return this.files.get(id) ?? null;
  }
  async update(id: string, text: string) {
    this.files.set(id, text);
  }
}

async function phone() {
  const vault = await Vault.open(new MemoryKV(), {memoryKiB: 1024, iterations: 1});
  return vault.createFamily({name: 'Asha', relation: '', deviceName: 'phone', password: 'lotus kettle rain mango'});
}

describe('document files', () => {
  it('sends new documents once, another phone fetches and opens them, removed ones leave', async () => {
    const drive = new MemoryShelves();
    const shelves = await makeShelves((name, text) => drive.create(name, text));
    const mom = await phone();
    const docs = [lockDoc('PAN card', [page]), lockDoc('Policy', [page, page]), lockDoc('Deed', [page])];
    for (const d of docs) await mom.keepDoc(d.ref.id, d.sealed, true);
    expect(await sendDocs(drive, shelves, mom)).toBe(3);
    expect(await sendDocs(drive, shelves, mom)).toBe(0);
    expect([...drive.files.values()].join('')).not.toContain('QUJDRA');

    const got = await fetchDoc(drive, shelves, docs[1].ref.id);
    expect(unlockDoc(docs[1].ref, got!)).toEqual([page, page]);

    await mom.dropDoc(docs[0].ref.id);
    expect(await mom.keptDoc(docs[0].ref.id)).toBeUndefined();
    expect(await sendDocs(drive, shelves, mom)).toBe(1);
    expect(await fetchDoc(drive, shelves, docs[0].ref.id)).toBeNull();
    expect(await fetchDoc(drive, shelves, docs[2].ref.id)).not.toBeNull();
  });

  it('keeps the shelf list in the locked family record', async () => {
    const mom = await phone();
    await mom.saveDocShelves(['shelfAAAAAAAA', 'shelfBBBBBBBB', 'bad id!', 'shelfCCCCCCCC', 'shelfDDDDDDDD']);
    expect((await mom.load()).docShelves).toEqual(['shelfAAAAAAAA', 'shelfBBBBBBBB', 'shelfCCCCCCCC', 'shelfDDDDDDDD']);
  });

  it('puts an older family four document files into one', async () => {
    const drive = new MemoryShelves();
    const four = [];
    for (let i = 0; i < 4; i++) four.push(await drive.create('old', JSON.stringify({format: 'potli-docs/1', docs: {}})));
    const mom = await phone();
    const docs = [lockDoc('PAN card', [page]), lockDoc('Policy', [page]), lockDoc('Deed', [page]), lockDoc('Will', [page])];
    for (const d of docs) await mom.keepDoc(d.ref.id, d.sealed, true);
    expect(await sendDocs(drive, four, mom)).toBe(4);
    const one = await drive.create('family', JSON.stringify({format: 'potli-docs/1', docs: {}}));
    await mergeShelves(drive, four, one);
    for (const d of docs) expect(unlockDoc(d.ref, (await fetchDoc(drive, [one], d.ref.id))!)).toEqual([page]);
  });
});
