import type {Sealed} from '../crypto/aead';
import type {Session} from '../vault/vault';
import {readShelf, shelfOf, SHELVES, type ShelfFile} from './lock';

/** The few Drive calls documents need, by file id. */
export interface ShelfStore {
  read(fileId: string): Promise<string | null>;
  update(fileId: string, text: string): Promise<unknown>;
}

/** Makes the family's document files in the family folder. */
export async function makeShelves(create: (name: string, text: string) => Promise<string>): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < SHELVES; i++) ids.push(await create(SHELVES === 1 ? 'potli-documents' : `potli-docs-${i}`, JSON.stringify(readShelf(null))));
  return ids;
}

/**
 * Puts this phone's new documents into the family's document files and takes
 * out removed ones. Each file is read, changed and written, then read again to
 * make sure another phone did not write over it at the same moment.
 */
export async function sendDocs(store: ShelfStore, shelves: string[], session: Session): Promise<number> {
  if (!shelves.length) return 0;
  const pending = await session.pendingDocs();
  const gone = await session.droppedDocs();
  if (!pending.length && !gone.length) return 0;
  let sent = 0;
  for (let s = 0; s < shelves.length; s++) {
    const add = pending.filter(p => shelfOf(p.id, shelves.length) === s);
    const drop = gone.filter(id => shelfOf(id, shelves.length) === s);
    if (!add.length && !drop.length) continue;
    for (let attempt = 0; attempt < 3; attempt++) {
      const shelf = readShelf(await store.read(shelves[s]));
      for (const p of add) shelf.docs[p.id] = p.sealed;
      for (const id of drop) delete shelf.docs[id];
      await store.update(shelves[s], JSON.stringify(shelf));
      const check = readShelf(await store.read(shelves[s]));
      if (add.every(p => check.docs[p.id]) && drop.every(id => !check.docs[id])) break;
      if (attempt === 2) throw new Error('Document file keeps changing');
    }
    for (const p of add) await session.docSent(p.id);
    for (const id of drop) await session.docSent(id, true);
    sent += add.length + drop.length;
  }
  return sent;
}

/**
 * Documents this phone keeps that the family file lacks (another phone's write
 * landed over them at the same moment) go back on the list to send.
 */
export async function resendMissing(store: ShelfStore, shelves: string[], session: Session): Promise<number> {
  if (!shelves.length) return 0;
  const gone = new Set(await session.droppedDocs());
  const ids = (await session.keptDocIds()).filter(id => !gone.has(id));
  if (!ids.length) return 0;
  const files = new Map<number, ShelfFile>();
  let again = 0;
  for (const id of ids) {
    const s = shelfOf(id, shelves.length);
    if (!files.has(s)) files.set(s, readShelf(await store.read(shelves[s])));
    if (files.get(s)!.docs[id]) continue;
    const sealed = await session.keptDoc(id);
    if (sealed) {
      await session.keepDoc(id, sealed, true);
      again++;
    }
  }
  return again;
}

/** Fetches one document's locked pages from its file. */
export async function fetchDoc(store: ShelfStore, shelves: string[], id: string): Promise<Sealed | null> {
  if (!shelves.length) return null;
  return readShelf(await store.read(shelves[shelfOf(id, shelves.length)])).docs[id] ?? null;
}

/** All documents of older families' separate document files, as one shelf. */
export async function readAllShelves(store: Pick<ShelfStore, 'read'>, old: string[]): Promise<ShelfFile> {
  const all: ShelfFile = readShelf(null);
  for (const id of old) {
    const t = await store.read(id);
    if (t === null) throw new Error('Document file missing');
    Object.assign(all.docs, readShelf(t).docs);
  }
  return all;
}

/** Puts older families' document files into one place (the family file), keeping what is there. */
export async function mergeShelves(store: ShelfStore, old: string[], into: string): Promise<void> {
  const all = await readAllShelves(store, old.filter(id => id !== into));
  for (let attempt = 0; attempt < 3; attempt++) {
    const target = readShelf(await store.read(into));
    const merged: ShelfFile = {format: 'potli-docs/1', docs: {...all.docs, ...target.docs}};
    await store.update(into, JSON.stringify(merged));
    const check = readShelf(await store.read(into));
    if (Object.keys(all.docs).every(id => check.docs[id])) return;
  }
  throw new Error('Document file keeps changing');
}
