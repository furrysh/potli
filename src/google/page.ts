import {DRIVE_SCOPE, GOOGLE, googleReady} from './config';
import {CHANNEL, decodeAsk, type GoogleAsk, type GoogleReply} from './channel';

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

/**
 * Sign-in goes to Google's own page in this same window and comes back here
 * (no second popup, which phones block when it does not follow a tap).
 * The ask is kept in this window's sessionStorage for the round trip.
 */
function arrival(): {ask: GoogleAsk; token?: TokenResponse} | null {
  const hash = location.hash;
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
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  // Google returns our nonce as "state": anything else did not come from this sign-in.
  if (q.get('state') !== ask.nonce) return {ask, token: {error: 'failed'}};
  if (q.get('error')) return {ask, token: {error: q.get('error') === 'access_denied' ? 'cancelled' : 'failed'}};
  return {ask, token: {access_token: q.get('access_token') ?? undefined, expires_in: Number(q.get('expires_in') ?? 3600)}};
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
  if (ask.pick.length) q.set('prompt', 'consent');
  location.replace(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);
}

let current: GoogleAsk | null = null;

function reply(r: GoogleReply) {
  const ch = new BroadcastChannel(CHANNEL);
  ch.postMessage(r);
  ch.close();
  status.textContent = r.ok ? 'Done. You can close this window.' : 'Closed. You can close this window.';
  setTimeout(() => window.close(), 400);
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
  if (!got) return void (status.textContent = 'Open this from Potli.');
  const ask = (current = got.ask);
  if (!googleReady()) return reply({nonce: ask.nonce, ok: false, reason: 'not-set-up'});
  if (!got.token) {
    status.textContent = 'Opening Google sign-in…';
    return goToGoogle(ask);
  }
  const token = got.token;
  if (!token.access_token) return reply({nonce: ask.nonce, ok: false, reason: token.error === 'cancelled' ? 'cancelled' : 'failed'});
  const expiresAt = Date.now() + ((token.expires_in ?? 3600) - 60) * 1000;
  if (!ask.pick.length) return reply({nonce: ask.nonce, ok: true, token: token.access_token, expiresAt, picked: []});

  // Joining member: confirm the family's Potli files once (Google's drive.file rule).
  await load('https://apis.google.com/js/api.js');
  await new Promise<void>(r => gapi.load('picker', () => r()));
  status.textContent = 'Select all the Potli files, then press Select.';
  const view = new google.picker.DocsView();
  view.setFileIds(ask.pick.join(','));
  view.setMode(google.picker.DocsViewMode.LIST);
  new google.picker.PickerBuilder()
    .addView(view)
    .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
    .enableFeature(google.picker.Feature.NAV_HIDDEN)
    .setTitle('Select all the Potli files')
    .setOAuthToken(token.access_token)
    .setDeveloperKey(GOOGLE.apiKey)
    .setAppId(GOOGLE.appId)
    .setCallback(d => {
      if (d.action === google.picker.Action.PICKED) reply({nonce: ask.nonce, ok: true, token: token.access_token!, expiresAt, picked: (d.docs ?? []).map(x => x.id)});
      else if (d.action === google.picker.Action.CANCEL) reply({nonce: ask.nonce, ok: false, reason: 'cancelled'});
    })
    .build()
    .setVisible(true);
}

main().catch(() => current && reply({nonce: current.nonce, ok: false, reason: 'failed'}));
