import {encodeAsk, PENDING_KEY, REPLY_KEY, type GoogleReply} from './channel';
import {perFamily} from '../vault/families';

export {PENDING_KEY, REPLY_KEY};

export interface GoogleAccess {
  token: string;
  expiresAt: number;
  picked: string[];
}

/** What Potli was doing when it went to Google, so it can carry on when it comes back. */
export type GooglePurpose =
  | {kind: 'connect'; home?: boolean}
  | {kind: 'sync'}
  | {kind: 'wake'}
  | {kind: 'access'}
  | {kind: 'docs'; home?: boolean}
  | {kind: 'doc'; itemId: string}
  | {kind: 'share'; email: string}
  | {kind: 'addPhone'}
  | {kind: 'recovery'}
  | {kind: 'join'; code: string; name: string; deviceName: string};

export type GoogleResult = GoogleAccess | {failed: Extract<GoogleReply, {ok: false}>['reason']};

export interface GoogleArrival {
  purpose: GooglePurpose;
  result: GoogleResult;
}

/**
 * Google sign-in happens in this same window: Potli goes to google.html, which goes to
 * Google and back, then returns here. Phones block or strand pop-up windows (an
 * installed app's pop-up opens in a separate browser tab that cannot talk back).
 * The ask and the reply travel in this tab's sessionStorage, which nothing else can read,
 * and are removed as soon as Potli starts again. The Drive token then lives in memory only.
 */
const MAX_AGE = 10 * 60_000;

/**
 * This phone uses Google Drive for the family copy, and with which account (a hint for Google, not a secret).
 * Each family Potli on this phone has its own, since families can be in different Google accounts.
 */
const GOOGLE_ON = 'potli-google';
export function rememberGoogleAccount(email?: string): void {
  try {
    const key = perFamily(GOOGLE_ON);
    const prev = JSON.parse(localStorage.getItem(key) ?? 'null') as {hint?: string} | null;
    localStorage.setItem(key, JSON.stringify({hint: email ?? prev?.hint ?? ''}));
  } catch {
    // Storage refused: Google simply asks which account.
  }
}
/** Forgets which Google account a family used (that family was erased from this phone). */
export function forgetGoogleAccount(db: string): void {
  try {
    localStorage.removeItem(perFamily(GOOGLE_ON, db));
  } catch {
    /* nothing kept */
  }
}
function googleAccount(): {hint: string} | null {
  try {
    return JSON.parse(localStorage.getItem(perFamily(GOOGLE_ON)) ?? 'null') as {hint: string} | null;
  } catch {
    return null;
  }
}

/** `account`: the Gmail to open Google on (a joining phone's invite says which); else the one this phone used last. */
export function goToGoogle(purpose: GooglePurpose, pick: string[] = [], silent = false, account?: string): void {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({nonce, purpose, at: Date.now()}));
  sessionStorage.removeItem(REPLY_KEY);
  const hint = account || googleAccount()?.hint || undefined;
  location.assign(`google.html#${encodeAsk({nonce, pick, silent, hint})}`);
}

const WOKE = 'potli-google-woke';
/**
 * When Potli opens on a phone that uses Google Drive, it first fetches a fresh
 * Google pass without showing anything (about a second), before the lock
 * screen. Then the family copy keeps updating for the next hour without going
 * to Google in the middle of something. Skipped when offline, right after
 * coming back from Google, or if tried in the last few minutes.
 */
export async function wakeGoogle(gapMs = 5 * 60_000): Promise<boolean> {
  try {
    if (!googleAccount() || arrival || sessionStorage.getItem(PENDING_KEY) || location.hash.includes('join=') || location.hash.includes('recover=')) return false;
    if (Date.now() - Number(sessionStorage.getItem(WOKE) ?? 0) < gapMs) return false;
    if (!navigator.onLine) return false;
    // Only leave the app when Google can be reached right now.
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 2000);
    await fetch('https://www.googleapis.com/discovery/v1/apis?name=drive&preferred=true&fields=kind', {signal: ctl.signal, cache: 'no-store', referrerPolicy: 'no-referrer'});
    clearTimeout(t);
    sessionStorage.setItem(WOKE, String(Date.now()));
    goToGoogle({kind: 'wake'}, [], true);
    return true;
  } catch {
    return false;
  }
}

/** Reads (and removes) what came back from Google. Exported for tests. */
export function readArrival(store: Pick<Storage, 'getItem' | 'removeItem'>, now = Date.now()): GoogleArrival | null {
  const pendingText = store.getItem(PENDING_KEY);
  const replyText = store.getItem(REPLY_KEY);
  store.removeItem(PENDING_KEY);
  store.removeItem(REPLY_KEY);
  if (!pendingText || !replyText) return null;
  try {
    const pending = JSON.parse(pendingText) as {nonce: string; purpose: GooglePurpose; at: number};
    const reply = JSON.parse(replyText) as GoogleReply;
    if (reply.nonce !== pending.nonce || now - pending.at > MAX_AGE) return null;
    return {
      purpose: pending.purpose,
      result: reply.ok ? {token: reply.token, expiresAt: reply.expiresAt, picked: reply.picked} : {failed: reply.reason},
    };
  } catch {
    return null;
  }
}

let arrival: GoogleArrival | null = typeof sessionStorage === 'undefined' ? null : readArrival(sessionStorage);

/** What Google sent back on this start, without using it up (to pick the first screen). */
export function peekArrival(): GoogleArrival | null {
  return arrival;
}

/** Uses up what Google sent back, if it was for one of these purposes. */
export function takeArrival(...kinds: GooglePurpose['kind'][]): GoogleArrival | null {
  if (!arrival || (kinds.length && !kinds.includes(arrival.purpose.kind))) return null;
  const a = arrival;
  arrival = null;
  return a;
}
