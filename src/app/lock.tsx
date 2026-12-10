import {createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode} from 'react';
import {createAutoLock} from '../logic/autoLock';

/** Locks after this long without a touch while open. */
export const IDLE_LOCK_MS = 3 * 60_000;

/** Potli locks this long after the phone leaves it (screen off, another app); what was open comes back after unlocking. */
export const LEAVE_LOCK_MS = 60_000;

/** While a hold is on (see useHoldOpen), a look away locks only after this long. */
export const HELD_LEAVE_LOCK_MS = 10 * 60_000;

interface Lock {
  isLocked: boolean;
  lock(): void;
  /** Keeps Potli open until `until` (ms since 1970), or ends the hold with 0. */
  holdUntil(until: number): void;
}
const Ctx = createContext<Lock | null>(null);

/**
 * Potli locks a minute after the phone leaves it (screen off, another app),
 * after 3 minutes without use, and on every reload or close (keys live only
 * in memory). Unlocking soon after brings back the same page (app/draft.tsx). Children of the unlocked app
 * unmount on lock, so revealed PINs and open screens are dropped (review F13).
 */
export function LockProvider({isLocked, onLock, children}: {isLocked: boolean; onLock(): void; children: ReactNode}) {
  const held = useRef(0);
  useEffect(() => {
    if (isLocked) return;
    held.current = 0;
    const auto = createAutoLock({idleMs: IDLE_LOCK_MS, graceMs: LEAVE_LOCK_MS, onLock, heldUntil: () => held.current, heldGraceMs: HELD_LEAVE_LOCK_MS});
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') auto.hidden();
      else auto.visible();
    };
    const onUse = () => auto.touch();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', auto.hidden);
    window.addEventListener('pointerdown', onUse);
    window.addEventListener('keydown', onUse);
    window.addEventListener('scroll', onUse, {passive: true});
    return () => {
      auto.dispose();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', auto.hidden);
      window.removeEventListener('pointerdown', onUse);
      window.removeEventListener('keydown', onUse);
      window.removeEventListener('scroll', onUse);
    };
  }, [isLocked, onLock]);

  const holdUntil = useCallback((until: number) => {
    held.current = until;
  }, []);
  const value = useMemo(() => ({isLocked, lock: onLock, holdUntil}), [isLocked, onLock, holdUntil]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLock(): Lock {
  const l = useContext(Ctx);
  if (!l) throw new Error('useLock outside LockProvider');
  return l;
}

/**
 * Keeps Potli open and the screen on while `until` is in the future (null: off).
 * For the phone showing the add-a-phone code: an older member can take many
 * minutes over Google sign-in on the new phone, and the code screen must still
 * be there. Without a touch it stays open; a look at another app gets
 * HELD_LEAVE_LOCK_MS. The hold ends when the screen closes or `until` passes.
 */
export function useHoldOpen(until: number | null): void {
  const {holdUntil} = useLock();
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    holdUntil(until);
    let wake: WakeLockSentinel | null = null;
    let alive = true;
    const keepAwake = () => {
      if (!alive || document.visibilityState !== 'visible' || Date.now() > until || (wake && !wake.released)) return;
      void navigator.wakeLock
        ?.request('screen')
        .then(w => {
          if (alive) wake = w;
          else void w.release();
        })
        .catch(() => undefined);
    };
    keepAwake();
    // The browser lets the screen sleep again whenever the page is hidden: ask again on return.
    document.addEventListener('visibilitychange', keepAwake);
    const end = setTimeout(() => void wake?.release().catch(() => undefined), Math.max(0, until - Date.now()));
    return () => {
      alive = false;
      holdUntil(0);
      clearTimeout(end);
      document.removeEventListener('visibilitychange', keepAwake);
      void wake?.release().catch(() => undefined);
    };
  }, [until, holdUntil]);
}
