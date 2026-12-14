import {useSyncExternalStore} from 'react';
import {hi} from './hi';
import {mr} from './mr';
import {bn} from './bn';

/**
 * Potli's languages (plan item 3). Every word on a screen goes through `t()`, written
 * in English. Each language is one file that maps the English words to its own
 * (src/i18n/hi.ts and so on), so adding a language later is one new file and one line
 * in LANGS. Anything not yet translated shows in English.
 *
 * Saved entries stay as they were typed. Only Potli's own words change.
 */
export type Lang = 'en' | 'hi' | 'mr' | 'bn';
export type Catalogue = Record<string, string>;

export const LANGS: Array<{code: Lang; name: string; english: string}> = [
  {code: 'en', name: 'English', english: 'English'},
  {code: 'hi', name: 'हिन्दी', english: 'Hindi'},
  {code: 'mr', name: 'मराठी', english: 'Marathi'},
  {code: 'bn', name: 'বাংলা', english: 'Bengali'},
];

const CATALOGUES: Record<Lang, Catalogue> = {en: {}, hi, mr, bn};
/** For speech (the scanner's spoken directions) and the page's lang attribute. */
export const SPEECH: Record<Lang, string> = {en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', bn: 'bn-IN'};

/** Dates and times written the way the chosen language writes them. */
export function dateLocale(): string {
  return SPEECH[current];
}

/** Kept on this phone (not in the locker), so the lock screen is in the right language too. */
const KEY = 'potli-lang';

function isLang(x: unknown): x is Lang {
  return typeof x === 'string' && x in CATALOGUES;
}

/** The phone's own language if Potli speaks it, else English. */
export function phoneLanguage(langs: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? []): Lang {
  for (const l of langs) {
    const code = l.toLowerCase().split('-')[0];
    if (isLang(code)) return code;
  }
  return 'en';
}

function saved(): Lang | null {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

let current: Lang = typeof window === 'undefined' ? 'en' : (saved() ?? phoneLanguage());
const listeners = new Set<() => void>();

function showLang() {
  if (typeof document !== 'undefined') document.documentElement.lang = current === 'en' ? 'en' : current;
}
showLang();

export function language(): Lang {
  return current;
}

/** Did this phone already choose a language (so setup need not ask)? */
export function hasChosenLanguage(): boolean {
  return saved() !== null;
}

export function setLanguage(lang: Lang): void {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage refused: the choice lasts until Potli closes.
  }
  showLang();
  for (const l of listeners) l();
}

/**
 * Potli's words in the chosen language. `{name}` marks a value put in, such as a
 * count or a person's name: `t('{count} found', {count: 3})`.
 */
export function t(english: string, values?: Record<string, string | number>, lang: Lang = current): string {
  const text = CATALOGUES[lang][english] || english;
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (all, k: string) => (k in values ? String(values[k]) : all));
}

/** Re-draws Potli when the language changes (used once, at the top of the app: Gate in App.tsx). */
export function useLanguage(): Lang {
  return useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => current,
  );
}
