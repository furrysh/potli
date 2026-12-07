import {createContext, useContext, useEffect, type ReactNode} from 'react';
import {createAutoLock} from '../logic/autoLock';

export const IDLE_LOCK_MS = 60_000;

interface Lock {
  isLocked: boolean;
  lock(): void;
}
const Ctx = createContext<Lock | null>(null);

/**
 * Potli locks on every close or switch away, after 1 minute without use, and
 * on every reload (keys live only in memory). Children of the unlocked app
 * unmount on lock, so revealed PINs and open screens are dropped (review F13).
 */
export function LockProvider({isLocked, onLock, children}: {isLocked: boolean; onLock(): void; children: ReactNode}) {
  useEffect(() => {
    if (isLocked) return;
    const auto = createAutoLock({idleMs: IDLE_LOCK_MS, onLock});
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') auto.hidden();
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
