import {useSyncExternalStore} from 'react';

/**
 * Potli's languages (plan item 3). Every word on a screen goes through `t()`, written
 * in English. Each language is one file that maps the English words to its own
 * (src/i18n/hi.ts and so on), so adding a language later is one new file and one line
 * in LANGS. Anything not yet translated shows in English.
 *
 * Saved entries stay as they were typed. Only Potli's own words change.
 */
export type Lang = 'en' | 'hi' | 'mr' | 'bn' | 'ta' | 'te' | 'kn' | 'ml' | 'gu' | 'pa' | 'or';
export type Catalogue = Record<string, string>;

export const LANGS: Array<{code: Lang; name: string; english: string}> = [
  {code: 'en', name: 'English', english: 'English'},
  {code: 'hi', name: 'हिन्दी', english: 'Hindi'},
  {code: 'mr', name: 'मराठी', english: 'Marathi'},
  {code: 'bn', name: 'বাংলা', english: 'Bengali'},
  {code: 'ta', name: 'தமிழ்', english: 'Tamil'},
  {code: 'te', name: 'తెలుగు', english: 'Telugu'},
  {code: 'kn', name: 'ಕನ್ನಡ', english: 'Kannada'},
  {code: 'ml', name: 'മലയാളം', english: 'Malayalam'},
  {code: 'gu', name: 'ગુજરાતી', english: 'Gujarati'},
  {code: 'pa', name: 'ਪੰਜਾਬੀ', english: 'Punjabi'},
  {code: 'or', name: 'ଓଡ଼ିଆ', english: 'Odia'},
];

/**
 * Each language's words come in their own file, fetched when that language is first
 * shown (Google Safe Browsing review, 22 Dec): the first page no longer carries every
 * phrase Potli has, such as the names of the PINs and passwords an entry can hold.
 * The offline copy keeps every file, so a language still opens without internet.
 */
const LOADERS: Record<Exclude<Lang, 'en'>, () => Promise<Catalogue>> = {
  hi: () => import('./hi').then(m => m.hi),
  mr: () => import('./mr').then(m => m.mr),
  bn: () => import('./bn').then(m => m.bn),
  ta: () => import('./ta').then(m => m.ta),
  te: () => import('./te').then(m => m.te),
  kn: () => import('./kn').then(m => m.kn),
  ml: () => import('./ml').then(m => m.ml),
  gu: () => import('./gu').then(m => m.gu),
  pa: () => import('./pa').then(m => m.pa),
  or: () => import('./or').then(m => m.or),
};
const CATALOGUES: Partial<Record<Lang, Catalogue>> = {en: {}};
const loading = new Map<Lang, Promise<void>>();
/** For speech (the scanner's spoken directions) and the page's lang attribute. */
export const SPEECH: Record<Lang, string> = {
  en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', gu: 'gu-IN', pa: 'pa-IN', or: 'or-IN',
};

/** Dates and times written the way the chosen language writes them. */
export function dateLocale(): string {
  return SPEECH[current];
}

/** Kept on this phone (not in the locker), so the lock screen is in the right language too. */
const KEY = 'potli-lang';

export function isLang(x: unknown): x is Lang {
  return typeof x === 'string' && LANGS.some(l => l.code === x);
}

/** Fetches a language's words once (they stay for the rest of the visit). Never fails: a language that cannot load shows English. */
export function loadLanguage(lang: Lang): Promise<void> {
  if (CATALOGUES[lang]) return Promise.resolve();
  let p = loading.get(lang);
  if (!p) {
    p = LOADERS[lang as Exclude<Lang, 'en'>]()
      .then(c => {
        CATALOGUES[lang] = c;
        version++;
        for (const l of listeners) l();
      })
      .catch(() => {
        loading.delete(lang);
      });
    loading.set(lang, p);
  }
  return p;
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
/** Goes up each time a language's words arrive, so the screens draw again. */
let version = 0;

function showLang() {
  if (typeof document !== 'undefined') document.documentElement.lang = current === 'en' ? 'en' : current;
}
showLang();

export function language(): Lang {
  return current;
}

/**
 * The open family's home language (Kshitij, 14 Dec: a family needs its own language and
 * English for official papers). It is kept with the family's name in the family file in
 * Google Drive, so every family phone gets it. Set by the store while Potli is unlocked;
 * null until the family has one.
 */
let home: Lang | null = null;

export function familyLanguage(): Lang | null {
  return home;
}

/**
 * Called by the store with the family's home language. A phone showing a language that is
 * neither the family's nor English (the family changed it) moves to the family's.
 */
export function setFamilyLanguage(lang: Lang | null): void {
  home = lang;
  if (lang && current !== lang && current !== 'en') setLanguage(lang);
  else for (const l of listeners) l();
}

/**
 * The languages in the day-to-day switch: the family's home language and English. Before
 * the family has one, this phone's own language and English, so nothing changes for anyone.
 */
export function switchLanguages(familyHome: Lang | null = home, shown: Lang = current): Lang[] {
  const own = familyHome ?? shown;
  return own === 'en' ? ['en'] : [own, 'en'];
}

/** Did this phone already choose a language (so setup need not ask)? */
export function hasChosenLanguage(): boolean {
  return saved() !== null;
}

export function setLanguage(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Storage refused: the choice lasts until Potli closes.
  }
  const show = () => {
    current = lang;
    showLang();
    for (const l of listeners) l();
  };
  // A language already here switches at once; another switches once its words arrive.
  if (CATALOGUES[lang]) show();
  else void loadLanguage(lang).then(show);
}

/**
 * Potli's words in the chosen language. `{name}` marks a value put in, such as a
 * count or a person's name: `t('{count} found', {count: 3})`.
 */
export function t(english: string, values?: Record<string, string | number>, lang: Lang = current): string {
  const text = CATALOGUES[lang]?.[english] || english;
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (all, k: string) => (k in values ? String(values[k]) : all));
}

/** Re-draws Potli when the language changes (used once, at the top of the app: Gate in App.tsx). */
export function useLanguage(): Lang {
  useSyncExternalStore(
    cb => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => `${current}#${version}`,
    () => `${current}#${version}`,
  );
  return current;
}

/** The family's home language from its saved details, if Potli speaks it (a newer Potli may know more). */
export function homeOf(profile: {language?: string} | null | undefined): Lang | null {
  return profile?.language && isLang(profile.language) ? profile.language : null;
}
