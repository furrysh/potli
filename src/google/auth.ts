import {encodeAsk, PENDING_KEY, REPLY_KEY, type GoogleReply} from './channel';

export {PENDING_KEY, REPLY_KEY};

export interface GoogleAccess {
  token: string;
  expiresAt: number;
  picked: string[];
}

/** What Potli was doing when it went to Google, so it can carry on when it comes back. */
export type GooglePurpose =
  | {kind: 'connect'}
  | {kind: 'sync'}
  | {kind: 'access'}
  | {kind: 'docs'; home?: boolean}
  | {kind: 'doc'; itemId: string}
  | {kind: 'share'; email: string}
  | {kind: 'addPhone'}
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

export function goToGoogle(purpose: GooglePurpose, pick: string[] = []): void {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({nonce, purpose, at: Date.now()}));
  sessionStorage.removeItem(REPLY_KEY);
  location.assign(`google.html#${encodeAsk({nonce, pick})}`);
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
