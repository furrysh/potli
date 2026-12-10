/**
 * The second backup (Kshitij, 9 Dec): a copy of the family file in another
 * member's Google Drive, so losing one Google account loses nothing. The phone
 * of the member who keeps it copies the family file across now and then; every
 * phone learns where it is from the family file, so any phone can switch to it.
 * The copy is the same locked, signed file: Google cannot read it either.
 */

/** Written in the family file's 'mirror' part, so every phone knows the second backup. */
export interface MirrorInfo {
  file: string;
  deviceId: string;
  by: string;
  /** When it was last copied (ISO). */
  at: string;
}

/** Kept only on the phone whose Google account holds the second backup. */
export interface MirrorKept {
  folder: string;
  file: string;
  /** The family file's Drive version last copied, and when. */
  version: string;
  at: number;
}

/** Copy at most this often (the family file can be several MB with documents). */
export const MIRROR_EVERY_MS = 15 * 60_000;
/** Note the copy time in the family file at most this often. */
export const MIRROR_NOTE_EVERY_MS = 6 * 60 * 60_000;

export function readMirror(text: string | null | undefined): MirrorInfo | null {
  try {
    const m = JSON.parse(text ?? 'null') as Partial<MirrorInfo> | null;
    if (!m || typeof m.file !== 'string' || !m.file || typeof m.deviceId !== 'string' || typeof m.by !== 'string' || typeof m.at !== 'string' || Number.isNaN(Date.parse(m.at))) return null;
    return {file: m.file, deviceId: m.deviceId, by: m.by, at: m.at};
  } catch {
    return null;
  }
}

export interface MirrorDrive {
  version(fileId: string): Promise<string>;
  read(fileId: string): Promise<string | null>;
  update(fileId: string, text: string): Promise<unknown>;
}

/**
 * Copies the family file into the second backup when it changed and the last
 * copy is old enough. Returns the new record of what was copied, or null if
 * nothing was done.
 */
export async function copyToMirror(drive: MirrorDrive, main: string, kept: MirrorKept, now = Date.now(), force = false): Promise<MirrorKept | null> {
  if (kept.file === main) return null;
  if (!force && now - kept.at < MIRROR_EVERY_MS) return null;
  const version = await drive.version(main);
  if (version && version === kept.version) return {...kept, at: now};
  const text = await drive.read(main);
  if (!text) return null;
  await drive.update(kept.file, text);
  return {...kept, version, at: now};
}
