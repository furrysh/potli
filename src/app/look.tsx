import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';

export type LookMode = 'system' | 'light' | 'dark';

/**
 * Light or dark look. Kept in memory only, like everything else in the
 * mock-up (no browser storage), so a reload goes back to the phone's setting.
 */
const LookContext = createContext<{mode: LookMode; setMode: (m: LookMode) => void; isDark: boolean} | null>(null);

function phonePrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function LookProvider({children, mode, setMode}: {children: ReactNode; mode: LookMode; setMode: (m: LookMode) => void}) {
  const [phoneDark, setPhoneDark] = useState(phonePrefersDark);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const q = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setPhoneDark(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  const isDark = mode === 'dark' || (mode === 'system' && phoneDark);
  return <LookContext.Provider value={{mode, setMode, isDark}}>{children}</LookContext.Provider>;
}

export function useLook() {
  const v = useContext(LookContext);
  if (!v) throw new Error('useLook outside LookProvider');
  return v;
}
