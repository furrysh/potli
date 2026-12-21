/** Messages between the Google sign-in page and Potli (same website, same tab only). */
/** sessionStorage keys for the same-window round trip to Google (this tab only). */
export const PENDING_KEY = 'potli-google-pending';
export const REPLY_KEY = 'potli-google-reply';

export type GoogleReply =
  | {nonce: string; ok: true; token: string; expiresAt: number; picked: string[]}
  | {nonce: string; ok: false; reason: 'cancelled' | 'failed' | 'not-set-up' | 'needs-sign-in'};

export interface GoogleAsk {
  nonce: string;
  /** Files to offer in the picker (joining members); empty for sign-in only. */
  pick: string[];
  /** No Google screens: get a fresh token only if Google can give it without asking. */
  silent?: boolean;
  /** The Google account last used on this phone, so Google need not ask which one. */
  hint?: string;
  /**
   * Set on the Google page only (never sent in the ask): this trip is the quiet check
   * before a pick, to see whether the account can already open the files.
   */
  quiet?: boolean;
}

const EMAIL = /^[^\s@,]{1,64}@[^\s@,]{1,190}$/;

export function encodeAsk(a: GoogleAsk): string {
  const q = new URLSearchParams({n: a.nonce, p: a.pick.join(',')});
  if (a.silent) q.set('s', '1');
  if (a.hint && EMAIL.test(a.hint)) q.set('h', a.hint);
  return q.toString();
}

export function decodeAsk(hash: string): GoogleAsk | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const nonce = q.get('n');
  if (!nonce || !/^[a-f0-9]{32}$/.test(nonce)) return null;
  const pick = (q.get('p') ?? '').split(',').filter(x => /^[A-Za-z0-9_-]{10,100}$/.test(x));
  const ask: GoogleAsk = {nonce, pick};
  if (q.get('s') === '1') ask.silent = true;
  const hint = q.get('h');
  if (hint && EMAIL.test(hint)) ask.hint = hint;
  return ask;
}
