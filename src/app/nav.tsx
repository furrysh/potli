import {peekArrival} from '../google/auth';
import {useDraft} from './draft';
import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';

export type Category = 'pins' | 'logins' | 'money' | 'insurance';

export type Route =
  | {name: 'home'}
  | {name: 'list'; category: Category}
  | {name: 'item'; id: string}
  | {name: 'add'; category?: Category}
  | {name: 'register'}
  | {name: 'family'}
  | {name: 'addPhone'}
  | {name: 'settings'}
  | {name: 'bin'}
  | {name: 'about'}
  | {name: 'print'; memberId: string}
  | {name: 'recoverySheet'}
  | {name: 'lostPhone'}
  | {name: 'note'; memberId: string};

/** Which way the last move went, for the slide: deeper, back, or none (first screen). */
export type NavDirection = 'push' | 'back' | 'none';

interface Nav {
  route: Route;
  depth: number;
  direction: NavDirection;
  canGoBack: boolean;
  go(r: Route): void;
  back(): void;
  replace(r: Route): void;
  reset(): void;
}

const Ctx = createContext<Nav | null>(null);

/** A tiny screen stack. The phone's own Back button (browser history) works too. */
export function NavProvider({children}: {children: ReactNode}) {
  // Back from Google sign-in: open the screen that asked for it.
  const draft = useDraft();
  const [stack, setStack] = useState<Route[]>(() => {
    const kind = peekArrival()?.purpose.kind;
    // Unlocked again soon after locking: reopen the same page.
    if (!kind && draft?.restoredStack) return draft.restoredStack;
    const a = peekArrival()?.purpose;
    if (a?.kind === 'doc') return [{name: 'home'}, {name: 'item', id: a.itemId}];
    if (a?.kind === 'docs' && a.home) return [{name: 'home'}];
    if (a?.kind === 'connect' && a.home) return [{name: 'home'}];
    if (kind === 'recovery') return [{name: 'home'}, {name: 'settings'}, {name: 'recoverySheet'}];
    if (kind === 'addPhone') return [{name: 'home'}, {name: 'family'}, {name: 'addPhone'}];
    if (kind === 'connect' || kind === 'share' || kind === 'sync' || kind === 'access' || kind === 'docs') return [{name: 'home'}, {name: 'settings'}];
    return [{name: 'home'}];
  });
  const [direction, setDirection] = useState<NavDirection>('none');
  const skipPop = useRef(false);
  useEffect(() => draft?.putStack(stack), [stack, draft]);

  // A screen stack restored after Google needs matching history entries, or Back would leave the page.
  const restored = useRef(stack.length);
  useEffect(() => {
    try {
      for (let i = 1; i < restored.current; i++) history.pushState(null, '');
    } catch {
      // History refused: the on-screen Back button still works.
    }
  }, []);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (skipPop.current) {
        skipPop.current = false;
        return;
      }
      // Android's back swipe already slides the pages itself (Chrome's own back
      // animation); sliding again on top of it looked jerky, so Potli then just shows the page.
      setDirection((e as PopStateEvent & {hasUAVisualTransition?: boolean}).hasUAVisualTransition ? 'none' : 'back');
      setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((r: Route) => {
    try {
      history.pushState(null, '');
    } catch {
      // Some preview frames refuse history; the on-screen Back button still works.
    }
    setDirection('push');
    setStack(s => [...s, r]);
    window.scrollTo(0, 0);
  }, []);
  const back = useCallback(() => {
    // Pop our own stack directly; keep browser history in step when it is there.
    setDirection('back');
    setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
    skipPop.current = true;
    try {
      history.back();
    } catch {
      skipPop.current = false;
    }
  }, []);
  const replace = useCallback((r: Route) => {
    setDirection('push');
    setStack(s => [...s.slice(0, -1), r]);
  }, []);
  const reset = useCallback(() => {
    setDirection('back');
    setStack([{name: 'home'}]);
  }, []);

  const value = useMemo(
    () => ({route: stack[stack.length - 1], depth: stack.length, direction, canGoBack: stack.length > 1, go, back, replace, reset}),
    [stack, direction, go, back, replace, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav(): Nav {
  const n = useContext(Ctx);
  if (!n) throw new Error('useNav outside NavProvider');
  return n;
}
