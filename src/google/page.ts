import {DRIVE_SCOPE, GOOGLE, googleReady} from './config';
import {decodeAsk, REPLY_KEY, type GoogleAsk, type GoogleReply} from './channel';
import {fullPagePick, googleAnswer, pickedFiles} from './onepick';
import {isFramed, showFramedNote} from '../app/framed';

/* Google's scripts (not bundled; loaded only on this page). Minimal typings. */
interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
declare const google: {
  picker: {
    DocsView: new () => {setFileIds(ids: string): unknown; setMode(m: unknown): unknown};
    DocsViewMode: {LIST: unknown};
    PickerBuilder: new () => PickerBuilder;
    Feature: {MULTISELECT_ENABLED: unknown; NAV_HIDDEN: unknown};
    Action: {PICKED: string; CANCEL: string};
  };
};
declare const gapi: {load(name: string, cb: () => void): void};
interface PickerBuilder {
  addView(v: unknown): PickerBuilder;
  setOAuthToken(t: string): PickerBuilder;
  setDeveloperKey(k: string): PickerBuilder;
  setAppId(id: string): PickerBuilder;
  enableFeature(f: unknown): PickerBuilder;
  setTitle(t: string): PickerBuilder;
  setCallback(cb: (d: {action: string; docs?: Array<{id: string}>}) => void): PickerBuilder;
  build(): {setVisible(v: boolean): void};
}

const status = document.getElementById('status')!;
const SAVED = 'potli-google-ask';
/** Files picked on Google's page, kept for one more quiet trip if Google sent them without a pass. */
const PICKED = 'potli-google-picked';

/**
 * Sign-in goes to Google's own page in this same window and comes back here
 * (no second popup, which phones block when it does not follow a tap).
 * The ask is kept in this window's sessionStorage for the round trip.
 */
function arrival(): {ask: GoogleAsk; token?: TokenResponse; picked?: string[]} | null {
  const hash = location.hash;
  const search = location.search;
  history.replaceState(null, '', location.pathname);
  const fresh = decodeAsk(hash);
  if (fresh) {
    sessionStorage.setItem(SAVED, JSON.stringify(fresh));
    return {ask: fresh};
  }
  const saved = sessionStorage.getItem(SAVED);
  sessionStorage.removeItem(SAVED);
  if (!saved) return null;
  const ask = JSON.parse(saved) as GoogleAsk;
  const q = googleAnswer(hash, search);
  // Google returns our nonce as "state": anything else did not come from this sign-in.
  if (q.get('state') !== ask.nonce) return {ask, token: {error: 'failed'}};
  const err = q.get('error');
  if (err) return {ask, token: {error: err === 'access_denied' ? 'cancelled' : /_required$/.test(err) ? 'needs-sign-in' : 'failed'}};
  return {
    ask,
    token: {access_token: q.get('access_token') ?? undefined, expires_in: Number(q.get('expires_in') ?? 3600)},
    picked: pickedFiles(q, ask.pick),
  };
}

function goToGoogle(ask: GoogleAsk) {
  const q = new URLSearchParams({
    client_id: GOOGLE.clientId,
    redirect_uri: location.origin + location.pathname,
    response_type: 'token',
    scope: DRIVE_SCOPE,
    state: ask.nonce,
    include_granted_scopes: 'true',
  });
  if (ask.hint) q.set('login_hint', ask.hint);
  if (ask.silent || ask.quiet) q.set('prompt', 'none');
  else if (ask.pick.length) {
    // Joining: Google shows the Potli files on its own full page, right after sign-in.
    // No Google window inside Potli, so iPhone's "Prevent Cross-Site Tracking" cannot block it.
    for (const [k, v] of Object.entries(fullPagePick(ask.pick))) q.set(k, v);
  }
  location.replace(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}

let current: GoogleAsk | null = null;

/** Can this pass already open every one of these files (picked before, or made with this account)? */
async function opensAll(token: string, files: string[]): Promise<boolean> {
  try {
    for (const id of files) {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=id`, {headers: {Authorization: `Bearer ${token}`}, referrerPolicy: 'no-referrer', cache: 'no-store'});
      if (!res.ok) return false;
    }
    return files.length > 0;
  } catch {
    return false;
  }
}

/** Goes to Google again for the same ask, with these changes, and keeps it for the way back. */
function goAgain(ask: GoogleAsk) {
  sessionStorage.setItem(SAVED, JSON.stringify(ask));
  status.textContent = 'Opening Google to connect your Drive…';
  goToGoogle(ask);
}

/** Hands the answer to Potli in this same tab and goes back to it. */
function reply(r: GoogleReply) {
  sessionStorage.setItem(REPLY_KEY, JSON.stringify(r));
  status.textContent = 'Going back to Potli…';
  location.replace('./');
}

function load(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(src));
    document.head.appendChild(s);
  });
}

async function main() {
  const got = arrival();
  if (!got) return location.replace('./');
  const ask = (current = got.ask);
  if (!googleReady()) return reply({nonce: ask.nonce, ok: false, reason: 'not-set-up'});
  if (!got.token) {
    // Files to pick: first a quiet check, with no Google screens. An account that can already
    // open them (the same Google account, or a phone added again) needs no pick at all.
    if (ask.pick.length && !ask.silent) return goAgain({...ask, quiet: true});
    status.textContent = 'Opening Google to connect your Drive…';
    return goToGoogle(ask);
  }
  const token = got.token;
  if (ask.quiet) {
    const expiresAt = Date.now() + ((token.expires_in ?? 3600) - 60) * 1000;
    if (token.access_token && (await opensAll(token.access_token, ask.pick))) return reply({nonce: ask.nonce, ok: true, token: token.access_token, expiresAt, picked: [...ask.pick]});
    // Not yet: Google shows the Potli files on its own page, as before.
    const {quiet: _done, ...loud} = ask;
    return goAgain(loud);
  }
  const pickedBefore = JSON.parse(sessionStorage.getItem(PICKED) ?? '[]') as string[];
  sessionStorage.removeItem(PICKED);
  if (!token.access_token && !token.error && got.picked?.length && !ask.silent) {
    // Files picked, but Google sent no pass with them: fetch the pass quietly, without asking again.
    sessionStorage.setItem(PICKED, JSON.stringify(got.picked));
    sessionStorage.setItem(SAVED, JSON.stringify({...ask, silent: true}));
    status.textContent = 'Going back to Potli…';
    return goToGoogle({...ask, silent: true});
  }
  if (!token.access_token) return reply({nonce: ask.nonce, ok: false, reason: token.error === 'cancelled' || token.error === 'needs-sign-in' ? token.error : 'failed'});
  const expiresAt = Date.now() + ((token.expires_in ?? 3600) - 60) * 1000;
  if (!ask.pick.length) return reply({nonce: ask.nonce, ok: true, token: token.access_token, expiresAt, picked: []});
  // Picked on Google's own page: done, with no Google window inside Potli.
  const picked = new Set<string>([...(got.picked ?? []), ...pickedBefore.filter(id => ask.pick.includes(id))]);
  if (ask.pick.every(id => picked.has(id))) return reply({nonce: ask.nonce, ok: true, token: token.access_token, expiresAt, picked: [...picked]});

  // Otherwise (an older Google page, or a file left unticked) the picker opens here for what is missing.

  // Joining member: confirm the family's Potli files once (Google's drive.file rule).
  await load('https://apis.google.com/js/api.js');
  await new Promise<void>(r => gapi.load('picker', () => r()));
  // Phones let Google's picker tick only one file at a time, so it opens again for each file still missing.
  const open = () => {
    const left = ask.pick.filter(id => !picked.has(id));
    const title = picked.size
      ? `${picked.size} of ${ask.pick.length} done. Pick the next Potli file`
      : ask.pick.length > 1 ? `Pick the Potli files (${ask.pick.length} in all)` : 'Pick the Potli file';
    status.textContent = `${title}, then press Select.`;
    const view = new google.picker.DocsView();
    view.setFileIds(left.join(','));
    view.setMode(google.picker.DocsViewMode.LIST);
    new google.picker.PickerBuilder()
      .addView(view)
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .enableFeature(google.picker.Feature.NAV_HIDDEN)
      .setTitle(title)
      .setOAuthToken(token.access_token!)
      .setDeveloperKey(GOOGLE.apiKey)
      .setAppId(GOOGLE.appId)
      .setCallback(d => {
        if (d.action === google.picker.Action.PICKED) {
          for (const x of d.docs ?? []) if (ask.pick.includes(x.id)) picked.add(x.id);
          if (ask.pick.every(id => picked.has(id))) reply({nonce: ask.nonce, ok: true, token: token.access_token!, expiresAt, picked: [...picked]});
          else setTimeout(open, 300);
        } else if (d.action === google.picker.Action.CANCEL) reply({nonce: ask.nonce, ok: false, reason: 'cancelled'});
      })
      .build()
      .setVisible(true);
  };
  open();
}

// Never inside another website's page (security audit finding 8). Kept in English: this page loads no translations.
if (isFramed()) showFramedNote('Potli only opens in its own tab. Open potli-furrysh.github.io/potli directly.');
else main().catch(() => current && reply({nonce: current.nonce, ok: false, reason: 'failed'}));
