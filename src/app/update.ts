// New releases of Potli. The offline copy (scripts/sw-template.js) fetches a new release
// in the background, but a phone that keeps Potli open in its recent apps never closes
// it, so the new release used to wait forever. Now Potli switches to it by itself at
// moments when nothing is lost (while opening, or while locked and out of sight), and
// Settings has "Check for updates".
import {APP_VERSION} from './version';

const UPDATED_KEY = 'potli-updated-from';
const CHECKED_KEY = 'potli-update-checked';
/** Looks for a new release at most this often by itself (each opening or return to Potli). */
const CHECK_EVERY_MS = 30 * 60_000;

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration('./').catch(() => undefined)) ?? null;
}

/** The version people see in a release's offline file (sw.js), straight from the website. */
async function publishedVersion(): Promise<string | null> {
  try {
    const res = await fetch('./sw.js', {cache: 'no-store'});
    if (!res.ok) return null;
    return /APP_VERSION = '([^']+)'/.exec(await res.text())?.[1] || null;
  } catch {
    return null;
  }
}

/** Waits until a release being fetched is ready (or fails). */
function installed(worker: ServiceWorker, ms = 45_000): Promise<boolean> {
  if (worker.state === 'installed' || worker.state === 'activated') return Promise.resolve(true);
  return new Promise(resolve => {
    const t = setTimeout(() => resolve(false), ms);
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' || worker.state === 'activated' || worker.state === 'redundant') {
        clearTimeout(t);
        resolve(worker.state !== 'redundant');
      }
    });
  });
}

export type UpdateCheck = {state: 'latest'} | {state: 'ready'; version: string} | {state: 'failed'};

/** Asks the website for a new release and fetches it, ready to switch to. */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!navigator.onLine) return {state: 'failed'};
  const reg = await registration();
  const published = await publishedVersion();
  if (!reg) return published && published !== APP_VERSION ? {state: 'ready', version: published} : published ? {state: 'latest'} : {state: 'failed'};
  try {
    await reg.update();
  } catch {
    return {state: 'failed'};
  }
  sessionStorage.setItem(CHECKED_KEY, String(Date.now()));
  const coming = reg.installing ?? reg.waiting;
  if (coming && (await installed(coming)) && reg.waiting) return {state: 'ready', version: published ?? 'new'};
  return published || !coming ? {state: 'latest'} : {state: 'failed'};
}

/** A new release is on this phone, waiting to take over. */
export async function updateWaiting(): Promise<boolean> {
  return !!(await registration())?.waiting;
}

/** Switches to the new release: Potli opens again (locked), then says it was updated. */
export async function applyUpdate(): Promise<boolean> {
  const reg = await registration();
  const waiting = reg?.waiting;
  if (!waiting) {
    // No offline copy here (some browsers): a fresh load brings the new release.
    if (!reg) {
      sessionStorage.setItem(UPDATED_KEY, APP_VERSION);
      location.reload();
      return true;
    }
    return false;
  }
  sessionStorage.setItem(UPDATED_KEY, APP_VERSION);
  await new Promise<void>(resolve => {
    const t = setTimeout(resolve, 4000);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      clearTimeout(t);
      resolve();
    });
    waiting.postMessage('potli-update');
  });
  location.reload();
  return true;
}

/** On opening: if a new release came in the background, switch to it before anything shows. */
export async function updateOnOpen(): Promise<boolean> {
  try {
    if (await updateWaiting()) return await applyUpdate();
  } catch {
    // Carry on with this release.
  }
  return false;
}

/** Looks for a new release in the background, at most every half hour. */
export function lookForUpdateQuietly(): void {
  const last = Number(sessionStorage.getItem(CHECKED_KEY) ?? 0);
  if (Date.now() - last < CHECK_EVERY_MS || !navigator.onLine) return;
  sessionStorage.setItem(CHECKED_KEY, String(Date.now()));
  void registration().then(reg => reg?.update().catch(() => undefined));
}

/** The version this phone had before an update just now (once), else null. */
export function takeUpdatedFrom(): string | null {
  const from = sessionStorage.getItem(UPDATED_KEY);
  if (from === null) return null;
  sessionStorage.removeItem(UPDATED_KEY);
  return from;
}
