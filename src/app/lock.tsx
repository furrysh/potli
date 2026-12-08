import {createContext, useContext, useEffect, type ReactNode} from 'react';
import {createAutoLock} from '../logic/autoLock';

/** Locks after this long without a touch while open. */
export const IDLE_LOCK_MS = 3 * 60_000;

/** How long Potli waits before locking after the phone leaves it (screen off, another app). Kept on this phone. */
const GRACE_KEY = 'potli-lock-grace';
export const GRACE_CHOICES = [0, 1, 3, 5] as const;
export function lockGraceMinutes(): number {
  const n = Number(localStorage.getItem(GRACE_KEY) ?? 3);
  return (GRACE_CHOICES as readonly number[]).includes(n) ? n : 3;
}
export function setLockGraceMinutes(n: number): void {
  localStorage.setItem(GRACE_KEY, String(n));
}

interface Lock {
  isLocked: boolean;
  lock(): void;
}
const Ctx = createContext<Lock | null>(null);

/**
 * Potli locks a few minutes after the phone leaves it (screen off, another
 * app; the person chooses 0-5 minutes), after 3 minutes without use, and on
 * every reload or close (keys live only in memory). Children of the unlocked app
 * unmount on lock, so revealed PINs and open screens are dropped (review F13).
 */
export function LockProvider({isLocked, onLock, children}: {isLocked: boolean; onLock(): void; children: ReactNode}) {
  useEffect(() => {
    if (isLocked) return;
    const auto = createAutoLock({idleMs: IDLE_LOCK_MS, graceMs: () => lockGraceMinutes() * 60_000, onLock});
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

  return <Ctx.Provider value={{isLocked, lock: onLock}}>{children}</Ctx.Provider>;
}

export function useLock(): Lock {
  const l = useContext(Ctx);
  if (!l) throw new Error('useLock outside LockProvider');
  return l;
}
