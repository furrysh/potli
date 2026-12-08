import {createContext, useContext, useEffect, type ReactNode} from 'react';
import {createAutoLock} from '../logic/autoLock';

/** Locks after this long without a touch while open. */
export const IDLE_LOCK_MS = 3 * 60_000;

/** Potli locks this long after the phone leaves it (screen off, another app); what was open comes back after unlocking. */
export const LEAVE_LOCK_MS = 60_000;

interface Lock {
  isLocked: boolean;
  lock(): void;
}
const Ctx = createContext<Lock | null>(null);

/**
 * Potli locks a minute after the phone leaves it (screen off, another app),
 * after 3 minutes without use, and on every reload or close (keys live only
 * in memory). Unlocking soon after brings back the same page (app/draft.tsx). Children of the unlocked app
 * unmount on lock, so revealed PINs and open screens are dropped (review F13).
 */
export function LockProvider({isLocked, onLock, children}: {isLocked: boolean; onLock(): void; children: ReactNode}) {
  useEffect(() => {
    if (isLocked) return;
    const auto = createAutoLock({idleMs: IDLE_LOCK_MS, graceMs: LEAVE_LOCK_MS, onLock});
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
