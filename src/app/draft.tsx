import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import type {Session} from '../vault/vault';
import type {Route} from './nav';

/** How long Potli carries on where it stopped after locking. */
export const DRAFT_MINUTES = 15;

export interface Draft {
  stack: Route[];
  screens: Record<string, unknown>;
}

interface DraftApi {
  /** The page stack to reopen on, if Potli locked a short while ago. */
  restoredStack: Route[] | null;
  /** A screen's saved state, once, if Potli locked while that screen was showing. */
  takeScreen<T>(name: Route['name']): T | null;
  /** Keeps a screen's state (null when it is finished). */
  putScreen(name: Route['name'], value: unknown): void;
  putStack(stack: Route[]): void;
}

const Ctx = createContext<DraftApi | null>(null);

/**
 * Remembers the open page and what was typed, so unlocking within a few minutes
 * carries on (older members lock the phone often while entering details). Kept
 * only on this phone, locked with the family key (Session.saveDraft).
 */
export function DraftProvider({session, children}: {session: Session; children: ReactNode}) {
  const [restored, setRestored] = useState<Draft | null | undefined>(undefined);
  const current = useRef<Draft>({stack: [{name: 'home'}], screens: {}});
  const taken = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    void session
      .takeDraft<Draft>(DRAFT_MINUTES * 60_000)
      .catch(() => null)
      .then(d => {
        if (!alive) return;
        if (d && Array.isArray(d.stack) && d.stack.length) current.current = d;
        setRestored(d && Array.isArray(d.stack) && d.stack.length > 1 ? d : null);
      });
    return () => {
      alive = false;
    };
  }, [session]);

  const save = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = undefined;
    const d = current.current;
    const top = d.stack[d.stack.length - 1]?.name;
    // On the Home page with nothing typed, there is nothing to carry on.
    const empty = d.stack.length <= 1 && !Object.values(d.screens).some(v => v !== null && v !== undefined);
    void session.saveDraft(empty || !top ? null : d).catch(() => undefined);
  }, [session]);
  const later = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 300);
  }, [save]);

  // Save at once when the phone leaves Potli: it may lock while away.
  useEffect(() => {
    const now = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', now);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', now);
      window.removeEventListener('pagehide', save);
      // Locking unmounts this: keep the latest state.
      save();
    };
  }, [save]);

  const takeScreen = useCallback(<T,>(name: Route['name']): T | null => {
    if (!restored || taken.current.has(name)) return null;
    taken.current.add(name);
    const top = restored.stack[restored.stack.length - 1];
    return top?.name === name ? ((restored.screens[name] as T) ?? null) : null;
  }, [restored]);
  const putScreen = useCallback(
    (name: Route['name'], value: unknown) => {
      current.current = {...current.current, screens: {...current.current.screens, [name]: value}};
      later();
    },
    [later],
  );
  const putStack = useCallback(
    (stack: Route[]) => {
      const names = new Set(stack.map(r => r.name));
      // A screen's typing is kept only while that screen is open.
      const screens = Object.fromEntries(Object.entries(current.current.screens).filter(([k]) => names.has(k as Route['name'])));
      current.current = {stack, screens};
      later();
    },
    [later],
  );

  if (restored === undefined) return null;
  return <Ctx.Provider value={{restoredStack: restored?.stack ?? null, takeScreen, putScreen, putStack}}>{children}</Ctx.Provider>;
}

export function useDraft(): DraftApi | null {
  return useContext(Ctx);
}
