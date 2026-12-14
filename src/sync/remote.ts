/**
 * Where the family copy lives. In the app this is ONE file in the organiser's
 * Google Drive folder (with the drive.file permission each member picks it once
 * when joining). It holds only locked data, in named parts.
 */
export interface Remote {
  read(name: FileName): Promise<string | null>;
  write(name: FileName, text: string): Promise<void>;
  /** Several parts in one write, so no other phone's write can land between them. */
  writeMany?(parts: Partial<Record<FileName, string>>): Promise<void>;
}

/** One entries part. */
export const BUNDLES = 1;
export type FileName = 'family' | 'inbox' | `bundle-${number}`;
export const FILE_NAMES: FileName[] = ['family', 'inbox', ...Array.from({length: BUNDLES}, (_, i) => `bundle-${i}` as const)];

/** Same behaviour as Drive, kept in memory: for tests. */
export class MemoryRemote implements Remote {
  files = new Map<string, string>();
  writes = 0;
  async read(name: FileName) {
    return this.files.get(name) ?? null;
  }
  async write(name: FileName, text: string) {
    this.writes++;
    this.files.set(name, text);
  }
}

/** One whole file, by itself. */
export interface OneFile {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

/**
 * Parts of the one family file: the family copy, the locked documents, and
 * `seen` (when each phone last updated; shown in Family and phones) and `backups`
 * (the day's first copy number, for backup numbers). Neither holds secrets.
 * `heir` is the heir's copy for the Family Recovery Sheet (sync/heir.ts), locked.
 */
export type PartName = FileName | 'docs' | 'seen' | 'backups' | 'mirror' | 'heir';
const PARTS: string[] = [...FILE_NAMES, 'docs', 'seen', 'backups', 'mirror', 'heir'];

export interface PackedFile {
  format: 'potli-copy/2';
  parts: Partial<Record<PartName, string>>;
}

/** Left in an old family file (v0.2.5 and before) once its contents moved into one file. */
export interface MovedFile {
  format: 'potli-moved/1';
  to: string;
  /** The one documents file that replaced the old four, if the family had documents turned on. */
  docs?: string;
}

export function unpack(text: string | null): PackedFile | null {
  if (text === null || text === '') return {format: 'potli-copy/2', parts: {}};
  try {
    const p = JSON.parse(text) as PackedFile;
    if (p?.format !== 'potli-copy/2' || typeof p.parts !== 'object' || !p.parts) return null;
    const parts: PackedFile['parts'] = {};
    for (const [k, v] of Object.entries(p.parts)) if (typeof v === 'string' && PARTS.includes(k)) parts[k as PartName] = v;
    return {format: 'potli-copy/2', parts};
  } catch {
    return null;
  }
}

const ID = /^[A-Za-z0-9_-]{10,100}$/;
export function movedTo(text: string | null): {to: string; docs?: string} | null {
  if (!text) return null;
  try {
    const m = JSON.parse(text) as MovedFile;
    if (m?.format !== 'potli-moved/1' || typeof m.to !== 'string' || !ID.test(m.to)) return null;
    return typeof m.docs === 'string' && ID.test(m.docs) ? {to: m.to, docs: m.docs} : {to: m.to};
  } catch {
    return null;
  }
}

export class UnreadableCopy extends Error {}

/**
 * All parts of the family copy in one file, so a new member picks just one
 * file in Google. A write reads the file, changes its own part and writes it
 * back, then reads again to be sure another phone did not write over it.
 */
export class PackedRemote implements Remote {
  private file: OneFile;
  private cached: PackedFile | null = null;
  private cachedAt = 0;
  constructor(file: OneFile) {
    this.file = file;
  }
  private async load(fresh: boolean): Promise<PackedFile> {
    if (!fresh && this.cached && Date.now() - this.cachedAt < 3000) return this.cached;
    const p = unpack(await this.file.read());
    if (!p) throw new UnreadableCopy('The family copy could not be read');
    this.cached = p;
    this.cachedAt = Date.now();
    return p;
  }
  /** Reads within a few seconds of each other (one sync round) share one download. */
  async read(name: PartName) {
    return (await this.load(false)).parts[name] ?? null;
  }
  async write(name: PartName, text: string) {
    await this.writeMany({[name]: text});
  }
  /** Reads the file, puts in these parts together, writes it, and reads again to be sure they all landed. */
  async writeMany(parts: Partial<Record<PartName, string>>) {
    const names = Object.keys(parts) as PartName[];
    for (let attempt = 0; attempt < 3; attempt++) {
      const p = await this.load(true);
      for (const n of names) p.parts[n] = parts[n];
      await this.file.write(JSON.stringify(p));
      const check = await this.load(true);
      if (names.every(n => check.parts[n] === parts[n])) return;
    }
    throw new Error('The family copy keeps changing');
  }
  /** Several parts in one write (used when moving an old family copy over). */
  async writeAll(parts: PackedFile['parts']) {
    await this.file.write(JSON.stringify({format: 'potli-copy/2', parts} satisfies PackedFile));
    this.cached = null;
  }
}
