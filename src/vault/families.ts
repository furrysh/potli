import {FIRST_DB, IndexedKV} from './storage';

/**
 * The family Potlis kept on this phone. Each family has its own database, with
 * its own keys, password and Google account, so families never mix. The first
 * keeps the database name it always had, so a phone with one family looks and
 * works exactly as before. Switching opens Potli afresh on the other family.
 *
 * Kept in this browser's storage: only database names and which one opens. Not secret.
 */
const KEY = 'potli-families';
/** 'potli', or 'potli-' and eight letters or digits for each further family. */
const NAME = /^potli(?:-[a-z0-9]{8})?$/;

/** The same prefix as the vault's plain settings (vault.ts K.setting). */
export const SETTING = 'set:';
/** The family's name, kept readable only while this phone holds two families or more, for the switch. */
export const FAMILY_LABEL = 'familyLabel';

interface Saved {
  list: string[];
  current: string;
}

function read(): Saved {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    const list = Array.isArray(s?.list) ? [...new Set(s.list.filter((n): n is string => typeof n === 'string' && NAME.test(n)))] : [];
    const current = typeof s?.current === 'string' && NAME.test(s.current) ? s.current : (list[0] ?? FIRST_DB);
    return {list: list.includes(current) ? list : [current, ...list], current};
  } catch {
    return {list: [FIRST_DB], current: FIRST_DB};
  }
}

function write(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage refused: Potli opens the first family */
  }
}

/** The database of the family that opens now. */
export function currentFamily(): string {
  return read().current;
}

/** Every family Potli on this phone (database names), the open one included. */
export function familyList(): string[] {
  return read().list;
}

/** True once this phone keeps more than one family. */
export function hasSeveralFamilies(): boolean {
  return familyList().length > 1;
}

/** A browser-storage key for this family alone; the first family keeps the plain key it always had. */
export function perFamily(base: string, db = currentFamily()): string {
  return db === FIRST_DB ? base : `${base}:${db}`;
}

/** Opens this family next time Potli starts (the caller starts Potli again). */
export function chooseFamily(db: string): void {
  const s = read();
  if (s.list.includes(db)) write({...s, current: db});
}

/** Makes room for another family and opens it next (setup starts there). Returns its database name. */
export function startAnotherFamily(random: () => string = randomName): string {
  const s = read();
  let db = `potli-${random()}`;
  while (s.list.includes(db) || !NAME.test(db)) db = `potli-${randomName()}`;
  write({list: [...s.list, db], current: db});
  return db;
}

function randomName(): string {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), b => abc[b % abc.length]).join('');
}

/**
 * Takes an erased family off the list. Returns the family that opens next, or
 * null when no family is left on this phone.
 */
export function dropFamily(db: string): string | null {
  const s = read();
  const list = s.list.filter(x => x !== db);
  if (!list.length) {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing kept */
    }
    return null;
  }
  const current = list.includes(s.current) ? s.current : list[0];
  write({list, current});
  return current;
}

/**
 * Adds family databases this browser has that the list lost (the list lives in
 * browser storage, which a browser can clear on its own). Best effort.
 */
export async function findFamilies(names?: string[]): Promise<void> {
  let found = names;
  if (!found) {
    try {
      found = ((await indexedDB.databases?.()) ?? []).map(d => d.name ?? '');
    } catch {
      return;
    }
  }
  const s = read();
  const more = found.filter(n => NAME.test(n) && !s.list.includes(n));
  if (more.length) write({...s, list: [...s.list, ...more]});
}

export interface FamilyCard {
  db: string;
  /** The family's name, if this phone knows it ('' if not). */
  name: string;
  /** Who this phone opens as in that family. */
  member: string;
  /** False while its setup is not finished. */
  isSetUp: boolean;
  isOpen: boolean;
}

/** What the switch shows for each family on this phone, in the order they were added. */
export async function familyCards(): Promise<FamilyCard[]> {
  const s = read();
  const out: FamilyCard[] = [];
  for (const db of s.list) {
    try {
      const [device, label] = await IndexedKV.peek(db, ['device', SETTING + FAMILY_LABEL]);
      const member = (device as {memberName?: unknown} | undefined)?.memberName;
      out.push({db, name: typeof label === 'string' ? label : '', member: typeof member === 'string' ? member : '', isSetUp: !!device, isOpen: db === s.current});
    } catch {
      out.push({db, name: '', member: '', isSetUp: false, isOpen: db === s.current});
    }
  }
  return out;
}

/** Plain values from every other family on this phone (for example its Drive file ids). */
export async function peekOtherFamilies(keys: string[]): Promise<unknown[][]> {
  const s = read();
  const out: unknown[][] = [];
  for (const db of s.list.filter(x => x !== s.current)) {
    try {
      out.push(await IndexedKV.peek(db, keys));
    } catch {
      /* that family's database could not be read now */
    }
  }
  return out;
}
