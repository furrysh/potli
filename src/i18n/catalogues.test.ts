import {describe, expect, test} from 'vitest';
import {hi} from './hi';
import {mr} from './mr';
import {bn} from './bn';
import {ta} from './ta';
import {te} from './te';
import {kn} from './kn';
import {ml} from './ml';
import {gu} from './gu';
import {pa} from './pa';
import {or} from './or';
import {examplePhrases, formPhrases, marks, phrasesIn} from './keys';
import {phoneLanguage, t} from './index';

// Every source file except tests and this folder, read as text.
const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!./**'], {query: '?raw', import: 'default', eager: true}) as Record<string, string>;

function allPhrases(): string[] {
  const out = new Set([...formPhrases(), ...examplePhrases()]);
  for (const src of Object.values(sources)) for (const p of phrasesIn(src)) out.add(p);
  return [...out].sort();
}

describe.each([
  ['Hindi', hi],
  ['Marathi', mr],
  ['Bengali', bn],
  ['Tamil', ta],
  ['Telugu', te],
  ['Kannada', kn],
  ['Malayalam', ml],
  ['Gujarati', gu],
  ['Punjabi', pa],
  ['Odia', or],
])('%s', (_, catalogue) => {
  const phrases = allPhrases();

  test('has every phrase Potli shows', () => {
    expect(phrases.filter(p => !catalogue[p]?.trim())).toEqual([]);
  });

  test('keeps every {name} mark', () => {
    expect(phrases.filter(p => catalogue[p] && marks(catalogue[p]).join() !== marks(p).join())).toEqual([]);
  });

  test('holds no phrase Potli no longer shows', () => {
    const known = new Set(phrases);
    expect(Object.keys(catalogue).filter(k => !known.has(k))).toEqual([]);
  });
});

test('finds the phrases in the code', () => {
  expect(allPhrases().length).toBeGreaterThan(500);
});

test('puts values in and falls back to English', () => {
  expect(t('{n} pages', {n: 3}, 'en')).toBe('3 pages');
  expect(t('Not a phrase Potli has', undefined, 'hi')).toBe('Not a phrase Potli has');
  expect(t('Next', undefined, 'hi')).toBe(hi['Next']);
});

test('picks the phone language when Potli speaks it', () => {
  expect(phoneLanguage(['mr-IN', 'en-IN'])).toBe('mr');
  expect(phoneLanguage(['ta-IN', 'bn-IN'])).toBe('ta');
  expect(phoneLanguage(['as-IN', 'bn-IN'])).toBe('bn');
  expect(phoneLanguage(['or-IN'])).toBe('or');
  expect(phoneLanguage(['fr-FR'])).toBe('en');
});
