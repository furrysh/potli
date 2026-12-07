import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import {createAutoLock} from '../logic/autoLock';
import {forgetOpenedScreens} from '../components/Loading';

export const IDLE_LOCK_MS = 60_000;

interface Lock {
  isLocked: boolean;
  unlock(): void;
  lock(): void;
}
const Ctx = createContext<Lock | null>(null);

/**
 * Potli locks on every close or switch away, after 1 minute without use, and
 * on every reload (state lives only in memory). Children of the unlocked app
 * unmount on lock, so revealed PINs and open screens are dropped (review F13).
 */
export function LockProvider({children}: {children: ReactNode}) {
  const [isLocked, setLocked] = useState(true);
  const lock = useCallback(() => {
    forgetOpenedScreens();
    setLocked(true);
  }, []);
  const unlock = useCallback(() => setLocked(false), []);

  useEffect(() => {
    if (isLocked) return;
    const auto = createAutoLock({idleMs: IDLE_LOCK_MS, onLock: lock});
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
  }, [isLocked, lock]);

  return <Ctx.Provider value={{isLocked, lock, unlock}}>{children}</Ctx.Provider>;
}

export function useLock(): Lock {
  const l = useContext(Ctx);
  if (!l) throw new Error('useLock outside LockProvider');
  return l;
}
