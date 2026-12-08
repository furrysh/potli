/** Messages between the Google sign-in page and Potli (same website, same tab only). */
/** sessionStorage keys for the same-window round trip to Google (this tab only). */
export const PENDING_KEY = 'potli-google-pending';
export const REPLY_KEY = 'potli-google-reply';

export type GoogleReply =
  | {nonce: string; ok: true; token: string; expiresAt: number; picked: string[]}
  | {nonce: string; ok: false; reason: 'cancelled' | 'failed' | 'not-set-up'};

export interface GoogleAsk {
  nonce: string;
  /** Files to offer in the picker (joining members); empty for sign-in only. */
  pick: string[];
}

export function encodeAsk(a: GoogleAsk): string {
  return new URLSearchParams({n: a.nonce, p: a.pick.join(',')}).toString();
}

export function decodeAsk(hash: string): GoogleAsk | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const nonce = q.get('n');
  if (!nonce || !/^[a-f0-9]{32}$/.test(nonce)) return null;
  const pick = (q.get('p') ?? '').split(',').filter(x => /^[A-Za-z0-9_-]{10,100}$/.test(x));
  return {nonce, pick};
}
