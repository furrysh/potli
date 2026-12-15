/**
 * Is the recovery sheet's link copy still good? The sheet's QR code opens a Drive
 * file that only the Google account which made it can write. Any phone signed in
 * to that account keeps it up to date (app/sync.tsx); now and then every phone looks
 * at it the way the person who takes over would, with no sign-in, and Home asks for
 * a new sheet when it is gone or has stayed behind for a long time.
 */

/** ok: nothing to do. gone: the QR code no longer opens anything. behind: not updated for two weeks. */
export type LinkHealth = 'ok' | 'gone' | 'behind';

export interface LinkCheck {
  /** The link copy this was about (the newest sheet's). */
  file: string;
  /** When it was last looked at. */
  at: number;
  state: LinkHealth;
  /** Since when it has been behind the family's list. */
  behindSince?: number;
}

/** Each phone looks at most every three days (one small call). */
export const LINK_CHECK_EVERY_MS = 3 * 24 * 60 * 60_000;
/** Behind for a short while is normal: the phone that keeps it may simply not have been opened. */
export const LINK_BEHIND_WARN_MS = 14 * 24 * 60 * 60_000;

/** Should this phone look at the link copy now? */
export function linkCheckDue(prev: LinkCheck | null, file: string, now: number): boolean {
  return !prev || prev.file !== file || now - prev.at >= LINK_CHECK_EVERY_MS;
}

/**
 * What a look found. `seen` is the mark written on the link copy ('' when it has
 * none, null when Google says it is gone or in the bin); `expected` is the mark of
 * what the family's list holds now.
 */
export function nextLinkCheck(prev: LinkCheck | null, file: string, seen: string | null, expected: string, now: number): LinkCheck {
  if (seen === null) return {file, at: now, state: 'gone'};
  if (seen === expected) return {file, at: now, state: 'ok'};
  const since = prev && prev.file === file && prev.behindSince !== undefined ? prev.behindSince : now;
  return {file, at: now, state: now - since >= LINK_BEHIND_WARN_MS ? 'behind' : 'ok', behindSince: since};
}

/** The state to show, from what was kept (an older sheet's check says nothing about the newest). */
export function linkHealthFor(check: LinkCheck | null, file: string | undefined): LinkHealth {
  return file && check && check.file === file ? check.state : 'ok';
}
