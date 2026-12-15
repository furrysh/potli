import {readRecoveryQr} from '../crypto/recovery';

/**
 * A recovery sheet's link (…#recover=CODE.FILE), read once and taken out of the
 * address bar at once, so the code does not stay on screen or in the page's address.
 */
export function takeRecoveryLink(): {code: string; file?: string} | null {
  if (!location.hash.startsWith('#recover=')) return null;
  const link = readRecoveryQr(location.href);
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch {
    // The address could not be changed; the code is read either way.
  }
  return link;
}
