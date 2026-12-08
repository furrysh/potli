import {open, seal, type Sealed} from '../crypto/aead';
import {b64, fromB64, fromUtf8, hash, random, utf8} from '../crypto/sodium';
import type {DocRef} from '../logic/types';

/** New families keep all documents in one file, so each member picks just one more file (drive.file). */
export const SHELVES = 1;
/** A document's pages: small JPEG data URLs made on the phone. */
export interface DocPages {
  pages: string[];
}

const PAGE = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const MAX_PAGES = 30;

const context = (id: string) => `potli/doc/v1:${id}`;

/** Locks a document's pages with a new key of its own; the key goes into the (locked, signed) entry. */
export function lockDoc(name: string, pages: string[], now = new Date()): {ref: DocRef; sealed: Sealed} {
  if (!pages.length || pages.length > MAX_PAGES || !pages.every(p => PAGE.test(p))) throw new Error('Not a document');
  const id = b64(random(12));
  const key = random(32);
  const body = utf8(JSON.stringify({pages} satisfies DocPages));
  const sealed = seal(key, body, context(id));
  return {ref: {id, name: name.trim().slice(0, 60) || 'Document', pages: pages.length, bytes: body.length, key: b64(key), addedAt: now.toISOString()}, sealed};
}

/** Opens a document's pages; throws if anything was changed or swapped. */
export function unlockDoc(ref: DocRef, sealed: Sealed): string[] {
  const parsed = JSON.parse(fromUtf8(open(fromB64(ref.key), sealed, context(ref.id)))) as DocPages;
  const pages = Array.isArray(parsed.pages) ? parsed.pages.filter(p => typeof p === 'string' && PAGE.test(p)) : [];
  if (!pages.length) throw new Error('Empty document');
  return pages;
}

/** Which document file holds this document (spreads them over the files). */
export function shelfOf(docId: string, count = SHELVES): number {
  return hash(docId, 16)[0] % Math.max(1, count);
}

export interface ShelfFile {
  format: 'potli-docs/1';
  docs: Record<string, Sealed>;
}

export function readShelf(text: string | null): ShelfFile {
  try {
    const f = text ? (JSON.parse(text) as ShelfFile) : null;
    if (f && f.format === 'potli-docs/1' && f.docs && typeof f.docs === 'object') return f;
  } catch {
    // An unreadable shelf is treated as empty; nothing on it opens without its key anyway.
  }
  return {format: 'potli-docs/1', docs: {}};
}
