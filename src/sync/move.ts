import type {DriveFiles} from '../google/drive';
import {mergeShelves} from '../docs/shelves';
import {FILE_NAMES, movedTo, unpack, type FileName, type MovedFile, type PackedFile} from './remote';

/** The Drive calls moving needs, by file id. */
export interface MoveDrive {
  read(fileId: string): Promise<string | null>;
  update(fileId: string, text: string): Promise<void>;
  createFile(name: string, parentId: string, text: string): Promise<string>;
}

/**
 * Older families (v0.2.5 and before) kept the family copy in three files, so a
 * new member had to pick three files in Google. The phone that made the family
 * copy puts everything into one file and leaves a note in the old family file;
 * other phones then pick the one new file once. Every part stays locked and
 * signed, so the note can at worst point at a copy that fails the checks.
 */
export async function moveToOneFile(drive: MoveDrive, ids: DriveFiles, shelves: string[] = []): Promise<DriveFiles> {
  if (ids.main || !ids.files?.family) return ids;
  const oldFamily = ids.files.family;
  const text = await drive.read(oldFamily);
  const to = movedTo(text);
  if (to) return {...ids, next: to.to, ...(to.docs ? {nextDocs: to.docs} : {})};
  // Only the phone that made the folder can make a file in it; others wait for it.
  if (!ids.folder) return ids;
  const parts: PackedFile['parts'] = {};
  for (const n of FILE_NAMES) {
    const id = ids.files[n as FileName];
    const t = id ? (n === 'family' ? text : await drive.read(id)) : null;
    if (t) parts[n] = t;
  }
  const folder = ids.folder;
  // Older families' four document files go into one too, so other phones allow both in one go.
  const docs = shelves.length > 1 && shelves.every(id => ids.docs?.includes(id)) ? await mergeShelves(drive, shelves, (name, t) => drive.createFile(name, folder, t)) : undefined;
  const main = await drive.createFile('potli-family', folder, JSON.stringify({format: 'potli-copy/2', parts} satisfies PackedFile));
  const check = unpack(await drive.read(main));
  if (!check || FILE_NAMES.some(n => check.parts[n] !== parts[n])) throw new Error('The new family file was not written');
  await drive.update(oldFamily, JSON.stringify({format: 'potli-moved/1', to: main, ...(docs ? {docs} : {})} satisfies MovedFile));
  return {folder, main, ...(docs ? {docs: [docs]} : ids.docs ? {docs: ids.docs} : {})};
}
