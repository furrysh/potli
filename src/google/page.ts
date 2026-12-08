import {DRIVE_SCOPE, GOOGLE, googleReady} from './config';
import {CHANNEL, decodeAsk, type GoogleReply} from './channel';

/* Google's scripts (not bundled; loaded only on this page). Minimal typings. */
interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}
declare const google: {
  accounts: {oauth2: {initTokenClient(o: {client_id: string; scope: string; callback(r: TokenResponse): void; error_callback?(e: unknown): void}): {requestAccessToken(o?: {prompt?: string}): void}}};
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
const ask = decodeAsk(location.hash);
history.replaceState(null, '', location.pathname);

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
  if (!ask) return void (status.textContent = 'Open this from Potli.');
  if (!googleReady()) return reply({nonce: ask.nonce, ok: false, reason: 'not-set-up'});
  await load('https://accounts.google.com/gsi/client');
  status.textContent = 'Sign in with Google to reach the family copy.';
  const token = await new Promise<TokenResponse>(resolve => {
    const client = google.accounts.oauth2.initTokenClient({client_id: GOOGLE.clientId, scope: DRIVE_SCOPE, callback: resolve, error_callback: () => resolve({error: 'cancelled'})});
    client.requestAccessToken({prompt: ask.pick.length ? 'consent' : ''});
  });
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

main().catch(() => ask && reply({nonce: ask.nonce, ok: false, reason: 'failed'}));
