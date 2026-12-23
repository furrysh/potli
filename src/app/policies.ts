/**
 * Potli's own policy pages, published with Potli itself (public/), kept apart from
 * the shared Furrysh and Tails United policies (Kshitij, 20 Dec 2026). They moved
 * off furrysh.com with the app on 23 Dec 2026, so furrysh.com keeps only the product page.
 */
export const POLICY = {
  privacy: 'https://potli-furrysh.firebaseapp.com/privacy.html',
  terms: 'https://potli-furrysh.firebaseapp.com/terms.html',
  retention: 'https://potli-furrysh.firebaseapp.com/data-retention.html',
} as const;

/**
 * Which version of the terms a person agreed to. Raise it when the wording
 * changes in a way people must agree to again.
 */
export const TERMS_VERSION = '2026-12';

const KEY = 'potli-agreed';

/** True once someone on this phone ticked "I agree" for the current terms. Not secret, so not locked. */
export function hasAgreed(): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as {version?: string} | null;
    return saved?.version === TERMS_VERSION;
  } catch {
    return false;
  }
}

/** Notes the tick, with when, so Potli does not ask again on this phone. */
export function recordAgreed(now = Date.now()): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({version: TERMS_VERSION, at: new Date(now).toISOString()}));
  } catch {
    /* Private browsing can refuse storage: the box then shows again next time. */
  }
}

/** Takes the tick back (the person unticked the box before starting). */
export function forgetAgreed(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to undo */
  }
}
