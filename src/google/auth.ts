import {CHANNEL, encodeAsk, type GoogleReply} from './channel';

export interface GoogleAccess {
  token: string;
  expiresAt: number;
  picked: string[];
}

/**
 * Opens the Google sign-in window (must be called from a tap). Resolves with
 * a short-lived Drive token, kept only in memory.
 */
export function askGoogle(pick: string[] = []): Promise<GoogleAccess | {failed: Extract<GoogleReply, {ok: false}>['reason']}> {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const win = window.open(`google.html#${encodeAsk({nonce, pick})}`, 'potli-google', 'popup,width=520,height=700,noopener');
  return new Promise(resolve => {
    const ch = new BroadcastChannel(CHANNEL);
    const done = (r: GoogleAccess | {failed: Extract<GoogleReply, {ok: false}>['reason']}) => {
      ch.close();
      clearTimeout(timer);
      resolve(r);
    };
    const timer = setTimeout(() => done({failed: 'cancelled'}), 5 * 60_000);
    ch.onmessage = (e: MessageEvent<GoogleReply>) => {
      if (e.data?.nonce !== nonce) return;
      done(e.data.ok ? {token: e.data.token, expiresAt: e.data.expiresAt, picked: e.data.picked} : {failed: e.data.reason});
    };
    void win;
  });
}
