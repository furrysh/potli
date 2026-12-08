/**
 * Where the family copy lives. In the app this is a fixed set of files in the
 * organiser's Google Drive folder (with the drive.file permission each member
 * picks these files once when joining). Every file holds only locked data.
 */
export interface Remote {
  read(name: FileName): Promise<string | null>;
  write(name: FileName, text: string): Promise<void>;
}

/** One entries file: the fewer files, the fewer each member must pick once with the drive.file permission. */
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
