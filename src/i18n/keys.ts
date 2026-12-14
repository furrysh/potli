import {FORMS, MONTHS, factLabelOf, type Field} from '../screens/add/forms';
import {initialItems} from '../data/examples';

/**
 * Every English phrase Potli shows, for the language check (catalogues.test.ts).
 * `t('…')` and `phrase('…')` in the code are found by reading the files; the add
 * forms are read here, because their words sit in one big table.
 */

/** Names of banks, apps and companies stay as they are written. */
const NAMES_KEPT = new Set(['issuer', 'app']);

export function formPhrases(): string[] {
  const out = new Set<string>(MONTHS);
  const field = (f: Field, isSecret: boolean) => {
    for (const x of [f.label, f.description, f.otherLabel, factLabelOf(f)]) if (x) out.add(x);
    if (isSecret) out.add(f.key);
    if (!NAMES_KEPT.has(f.key) || f.key === 'app') for (const o of f.options ?? []) if (f.key !== 'emi' && !(f.key === 'app' && o !== 'Bank app' && o !== 'Other')) out.add(o);
    if (NAMES_KEPT.has(f.key) && f.options?.includes('Other')) out.add('Other');
  };
  for (const form of Object.values(FORMS)) {
    for (const x of [form.identityTitle, form.detailsTitle, form.secretTitle, form.note]) if (x) out.add(x);
    for (const f of [...form.identity, ...form.details]) field(f, false);
    for (const f of form.secrets) field(f, true);
  }
  return [...out];
}

/** Codes that read the same in every language. */
const CODES = new Set(['BO ID', 'IFSC', 'UPI ID']);

/** The labels on the made-up examples ("Starts with", "Expires"), shown with `t()` on an entry. */
export function examplePhrases(): string[] {
  return [...new Set(initialItems.flatMap(i => i.facts.map(([k]) => k)))].filter(k => !CODES.has(k));
}

const CALL = /\b(?:t|tr|phrase)\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g;

/** The literal phrases in one file's `t('…')` and `phrase('…')` calls. */
export function phrasesIn(source: string): string[] {
  const out: string[] = [];
  for (const m of source.matchAll(CALL)) out.push((m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
  return out;
}

/** The `{name}` marks in a phrase, sorted. */
export function marks(s: string): string[] {
  return [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
}
