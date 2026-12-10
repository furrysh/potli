// Install to Home Screen and the offline copy (service worker).
import {lookForUpdateQuietly} from './update';
// iPhone keeps a Home Screen app's storage apart from Safari's, and Safari may clear
// a website's storage after a week unused, so Potli asks to be installed first.

type InstallPrompt = Event & {prompt: () => Promise<void>; userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>};

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e as InstallPrompt;
    listeners.forEach(l => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach(l => l());
  });
}

export type Platform = 'iphone' | 'android' | 'other';

export function platform(ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints): Platform {
  if (/iPhone|iPad|iPod/.test(ua)) return 'iphone';
  // iPadOS reports itself as a Mac with a touch screen.
  if (/Macintosh/.test(ua) && touchPoints > 1) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

export function isInstalled(): boolean {
  const nav = navigator as Navigator & {standalone?: boolean};
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function canPromptInstall(): boolean {
  return deferred !== null;
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows the browser's own install question (Android Chrome and computers). */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null;
  await e.prompt();
  const {outcome} = await e.userChoice;
  listeners.forEach(l => l());
  return outcome === 'accepted';
}

const SW_URL = './sw.js';

/** Registers the offline copy. The page's Trusted Types rule allows only this one policy, for this one file. */
export function registerOfflineCopy(): void {
  if (!('serviceWorker' in navigator)) return;
  const tt = (window as Window & {trustedTypes?: {createPolicy: (n: string, p: {createScriptURL: (s: string) => string}) => {createScriptURL: (s: string) => unknown}}}).trustedTypes;
  const url = tt
    ? tt.createPolicy('potli-sw', {
        createScriptURL: s => {
          if (s !== SW_URL) throw new TypeError('Not Potli’s offline file');
          return s;
        },
      }).createScriptURL(SW_URL)
    : SW_URL;
  navigator.serviceWorker
    .register(url as string, {scope: './', updateViaCache: 'none'})
    .then(() => {
      // Look for a new release on opening and each time Potli comes back to the front.
      lookForUpdateQuietly();
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && lookForUpdateQuietly());
    })
    .catch(() => {
      // No offline copy: Potli still works while online.
    });
}
