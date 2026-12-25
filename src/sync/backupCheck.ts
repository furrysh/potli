import {envelopeHash, type Envelope} from '../vault/records';
import {checkFamilyFile, type FamilyFile} from './engine';
import {BUNDLES, unpack} from './remote';
import type {MirrorInfo} from './mirror';

/**
 * The backup check (Potli plan, later ideas; Kshitij, 25 Dec: no manager role, so
 * nobody has to remember it). Once a month the phone that keeps the second backup
 * opens that copy from Google Drive the way a family phone would after losing the
 * first one: the signed family file, then every entry it lists. If it does not open,
 * the phone copies the family file across again and checks once more; if it still
 * does not open, it starts a new second backup. Only when that fails too does Home
 * say anything.
 *
 * Other phones cannot open that copy without a Google step (it was made by another
 * phone's account), so they watch only its date: a second backup that nobody has
 * updated for two weeks (its phone lost, or Potli no longer used on it) is taken
 * over by the next phone on another Google account.
 */
export const CHECK_EVERY_MS = 30 * 24 * 60 * 60_000;
export const STALE_AFTER_MS = 14 * 24 * 60 * 60_000;

export type BackupCheck = {ok: true; entries: number} | {ok: false; problem: 'empty' | 'unreadable' | 'bad-signature' | 'missing-entries' | 'cannot-open'};

/** Kept on the keeping phone: when it last checked, and how that went. */
export interface BackupCheckMark {
  at: number;
  ok: boolean;
  /** Days in a row it did not open, after every repair was tried. */
  fails?: number;
}

/** After this many failed days Home says so: by then it is not a passing Google hiccup. */
export const WARN_AFTER_FAILS = 3;

function parse<T>(text: string | undefined): T | null {
  if (text === undefined) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** Opens a copy of the family file as a phone would after a switch to it. Nothing is changed on this phone. */
export function checkBackupText(text: string | null, canOpen: (env: Envelope) => boolean): BackupCheck {
  const packed = unpack(text);
  if (!packed) return {ok: false, problem: 'unreadable'};
  const fam = parse<FamilyFile>(packed.parts.family);
  if (!fam) return {ok: false, problem: packed.parts.family === undefined ? 'empty' : 'unreadable'};
  if (checkFamilyFile(fam) !== 'ok') return {ok: false, problem: 'bad-signature'};
  const byId = new Map<string, Envelope>();
  for (let i = 0; i < BUNDLES; i++) {
    const raw = packed.parts[`bundle-${i}`];
    if (raw === undefined) continue;
    const bundle = parse<{envelopes?: Envelope[]}>(raw);
    if (!bundle || !Array.isArray(bundle.envelopes)) return {ok: false, problem: 'unreadable'};
    for (const env of bundle.envelopes) byId.set(env.id, env);
  }
  let entries = 0;
  for (const [id, h] of Object.entries(fam.index ?? {})) {
    const env = byId.get(id);
    if (!env || envelopeHash(env) !== h) return {ok: false, problem: 'missing-entries'};
    if (!canOpen(env)) return {ok: false, problem: 'cannot-open'};
    entries++;
  }
  return {ok: true, entries};
}

/** The keeping phone checks once a month (and at once if the last check failed a day ago or more). */
export function checkDue(mark: BackupCheckMark | null, now = Date.now()): boolean {
  if (!mark) return true;
  return now - mark.at >= (mark.ok ? CHECK_EVERY_MS : 24 * 60 * 60_000);
}

/** Nobody has updated the second backup for two weeks. */
export function isStale(info: MirrorInfo | null, now = Date.now()): boolean {
  return !!info && now - Date.parse(info.at) > STALE_AFTER_MS;
}
