import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';

export type Category = 'pins' | 'logins' | 'money' | 'insurance';

export type Route =
  | {name: 'home'}
  | {name: 'list'; category: Category}
  | {name: 'item'; id: string}
  | {name: 'add'}
  | {name: 'register'}
  | {name: 'family'}
  | {name: 'addPhone'}
  | {name: 'removed'; deviceName: string; memberId: string}
  | {name: 'settings'}
  | {name: 'phoneCheck'}
  | {name: 'bin'}
  | {name: 'about'};

interface Nav {
  route: Route;
  canGoBack: boolean;
  go(r: Route): void;
  back(): void;
  replace(r: Route): void;
  reset(): void;
}

const Ctx = createContext<Nav | null>(null);

/** A tiny screen stack. The phone's own Back button (browser history) works too. */
export function NavProvider({children}: {children: ReactNode}) {
  const [stack, setStack] = useState<Route[]>([{name: 'home'}]);

  useEffect(() => {
    const onPop = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback((r: Route) => {
    history.pushState(null, '');
    setStack(s => [...s, r]);
    window.scrollTo(0, 0);
  }, []);
  const back = useCallback(() => history.back(), []);
  const replace = useCallback((r: Route) => setStack(s => [...s.slice(0, -1), r]), []);
  const reset = useCallback(() => setStack([{name: 'home'}]), []);

  const value = useMemo(
    () => ({route: stack[stack.length - 1], canGoBack: stack.length > 1, go, back, replace, reset}),
    [stack, go, back, replace, reset],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav(): Nav {
  const n = useContext(Ctx);
  if (!n) throw new Error('useNav outside NavProvider');
  return n;
}
