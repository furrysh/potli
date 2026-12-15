import {open, seal, type Sealed} from '../crypto/aead';
import {openWithRecovery, sealToRecovery} from '../crypto/recovery';
import {fromUtf8, hex, hash, utf8, wipe} from '../crypto/sodium';
import {readShelf} from '../docs/lock';
import type {DocRef, Item, ItemType, Member} from '../logic/types';
import {unpack} from './remote';

/**
 * The heir's copy, for the Family Recovery Sheet (architecture plan). It holds what
 * the Family register shows, the people and the keys of the scanned papers, and
 * never a PIN or password: Kshitij, 14 Dec, "Register and papers only". It is locked
 * with its own key, which only the sheet's code opens, so the code cannot open the
 * family's entries themselves.
 */
export interface HeirPerson {
  id: string;
  name: string;
  relation: string;
  /** Looked after by (a person's name), for people without a phone. */
  caretaker?: string;
}

export interface HeirItem {
  id: string;
  type: ItemType;
  title: string;
  ownerId: string;
  facts: Array<[string, string]>;
  docs?: DocRef[];
}

export interface HeirSnapshot {
  family: string;
  people: HeirPerson[];
  items: HeirItem[];
}

export interface HeirCopy extends HeirSnapshot {
  /** When a family phone last put this copy in Google Drive. */
  updatedAt: string;
}

/** What goes into the copy, and nothing else: only listed fields are copied, so a secret can never ride along. */
export function heirSnapshot(args: {family: string; members: Member[]; items: Item[]}): HeirSnapshot {
  const nameOf = new Map(args.members.map(m => [m.id, m.name]));
  const items = args.items
    .filter(i => !i.inBin)
    .map(i => ({
      id: i.id,
      type: i.type,
      title: i.title,
      ownerId: i.ownerId,
      facts: i.facts.map(([k, v]) => [k, v] as [string, string]),
      ...(i.docs?.length ? {docs: i.docs.map(d => ({id: d.id, name: d.name, pages: d.pages, bytes: d.bytes, key: d.key, addedAt: d.addedAt}))} : {}),
    }));
  const owners = new Set(items.map(i => i.ownerId));
  const people = args.members
    .filter(m => !m.leftAt || owners.has(m.id))
    .map(m => ({id: m.id, name: m.name, relation: m.relation, ...(m.caretakerId && nameOf.get(m.caretakerId) ? {caretaker: nameOf.get(m.caretakerId)} : {})}));
  return {family: args.family, people, items};
}

/** The heir part as it sits in the family file. Only `to` and `digest` can be read without the code. */
export interface HeirPart {
  format: 'potli-heir/1';
  /** The sheet's public lock this copy is sealed to. */
  to: string;
  /** The copy's key, sealed so only the sheet's code opens it. */
  key: string;
  /** A keyed fingerprint of the contents, so phones can tell if it needs writing again without opening it. */
  digest: string;
  box: Sealed;
}

const CONTEXT = 'potli/heir/v1';

function digestOf(snapshot: HeirSnapshot, heirKey: Uint8Array): string {
  return hex(hash(utf8(JSON.stringify(snapshot)), 16, heirKey));
}

export function readHeirPart(text: string | null): HeirPart | null {
  if (!text) return null;
  try {
    const p = JSON.parse(text) as HeirPart;
    if (p?.format !== 'potli-heir/1' || typeof p.to !== 'string' || typeof p.key !== 'string' || typeof p.digest !== 'string' || typeof p.box?.n !== 'string' || typeof p.box?.c !== 'string') return null;
    return p;
  } catch {
    return null;
  }
}

/** Does the family file need a new heir copy (none yet, a new sheet, or changed entries)? */
export function heirPartIsStale(existing: string | null, snapshot: HeirSnapshot, heirKey: Uint8Array, publicKey: string): boolean {
  const p = readHeirPart(existing);
  return !p || p.to !== publicKey || p.digest !== digestOf(snapshot, heirKey);
}

export function makeHeirPart(snapshot: HeirSnapshot, heirKey: Uint8Array, publicKey: string, now = new Date()): string {
  const copy: HeirCopy = {...snapshot, updatedAt: now.toISOString()};
  const part: HeirPart = {
    format: 'potli-heir/1',
    to: publicKey,
    key: sealToRecovery(heirKey, publicKey),
    digest: digestOf(snapshot, heirKey),
    box: seal(heirKey, utf8(JSON.stringify(copy)), CONTEXT),
  };
  return JSON.stringify(part);
}

/** not-potli: none of the files is a Potli file; no-copy: a family file without a recovery copy. */
export type HeirOpenProblem = 'not-potli' | 'no-copy' | 'wrong-code';

/** Opens the heir part with the sheet's code. */
export function openHeirPart(text: string, code: string): HeirCopy {
  const p = readHeirPart(text);
  if (!p) throw new HeirOpenError('no-copy');
  let key: Uint8Array;
  try {
    key = openWithRecovery(p.key, code);
  } catch {
    throw new HeirOpenError('wrong-code');
  }
  try {
    return cleanCopy(JSON.parse(fromUtf8(open(key, p.box, CONTEXT))));
  } catch {
    throw new HeirOpenError('no-copy');
  } finally {
    wipe(key);
  }
}

export class HeirOpenError extends Error {
  readonly problem: HeirOpenProblem;
  constructor(problem: HeirOpenProblem) {
    super(problem);
    this.problem = problem;
  }
}

const str = (x: unknown) => (typeof x === 'string' ? x : '');

function cleanCopy(raw: unknown): HeirCopy {
  const o = (raw ?? {}) as Record<string, unknown>;
  const people = (Array.isArray(o.people) ? o.people : []).map(p => {
    const q = (p ?? {}) as Record<string, unknown>;
    return {id: str(q.id), name: str(q.name), relation: str(q.relation), ...(str(q.caretaker) ? {caretaker: str(q.caretaker)} : {})};
  });
  const items = (Array.isArray(o.items) ? o.items : []).map(i => {
    const q = (i ?? {}) as Record<string, unknown>;
    const facts = (Array.isArray(q.facts) ? q.facts : []).filter((f): f is [string, string] => Array.isArray(f) && typeof f[0] === 'string' && typeof f[1] === 'string');
    const docs = (Array.isArray(q.docs) ? q.docs : []).filter((d): d is DocRef => !!d && typeof (d as DocRef).id === 'string' && typeof (d as DocRef).key === 'string' && typeof (d as DocRef).name === 'string');
    return {id: str(q.id), type: str(q.type) as ItemType, title: str(q.title), ownerId: str(q.ownerId), facts, ...(docs.length ? {docs} : {})};
  });
  return {family: str(o.family), updatedAt: str(o.updatedAt), people, items};
}

/**
 * What the heir picked from Google's download: the family file (and perhaps its
 * second backup), and for families from before v0.2.7 documents files of their own.
 * Opens the newest heir copy the code fits, and gathers every locked paper.
 */
export function openHeirFiles(texts: string[], code: string): {copy: HeirCopy; papers: Map<string, Sealed>} {
  const heirs: string[] = [];
  const papers = new Map<string, Sealed>();
  let isPotli = false;
  const addShelf = (text: string | null | undefined) => {
    if (!text) return;
    for (const [id, sealed] of Object.entries(readShelf(text).docs)) {
      papers.set(id, sealed);
      isPotli = true;
    }
  };
  for (const text of texts) {
    const packed = text.trim() ? unpack(text) : null;
    if (packed && Object.keys(packed.parts).length) {
      isPotli = true;
      if (packed.parts.heir) heirs.push(packed.parts.heir);
      addShelf(packed.parts.docs);
    } else addShelf(text);
  }
  if (!heirs.length) throw new HeirOpenError(isPotli ? 'no-copy' : 'not-potli');
  let best: HeirCopy | null = null;
  let problem: HeirOpenProblem = 'no-copy';
  for (const h of heirs) {
    try {
      const c = openHeirPart(h, code);
      if (!best || c.updatedAt > best.updatedAt) best = c;
    } catch (e) {
      if (e instanceof HeirOpenError && e.problem === 'wrong-code') problem = 'wrong-code';
    }
  }
  if (!best) throw new HeirOpenError(problem);
  return {copy: best, papers};
}

/**
 * The recovery sheet's link copy (Kshitij, 14 Dec: "the link in the QR code"): a
 * small file of its own in Google Drive that anyone with the sheet's link can
 * download, so the person who takes over needs no Google account and no file to
 * find. It holds only the heir part (locked, opened by the sheet's code alone) and
 * the locked scanned papers that copy lists, never the family's entries or keys.
 */
export function heirLinkCopy(heirPartText: string, docsPart: string | null, docIds: Iterable<string>): {text: string; mark: string} {
  const part = readHeirPart(heirPartText);
  if (!part) throw new Error('No heir part to copy');
  const all = readShelf(docsPart).docs;
  const docs: Record<string, Sealed> = {};
  for (const id of [...new Set(docIds)].sort()) if (all[id]) docs[id] = all[id];
  const text = JSON.stringify({format: 'potli-copy/2', parts: {heir: heirPartText, docs: JSON.stringify({format: 'potli-docs/1', docs})}});
  // Tells, without downloading the copy, whether it needs writing again.
  const mark = hex(hash(utf8(`${part.to}\n${part.digest}\n${Object.keys(docs).join(',')}`), 16));
  return {text, mark};
}
