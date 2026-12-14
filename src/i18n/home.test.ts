import {afterEach, expect, test} from 'vitest';
import {homeOf, language, setFamilyLanguage, setLanguage, switchLanguages} from './index';

afterEach(() => {
  setFamilyLanguage(null);
  setLanguage('en');
});

test('the switch shows the family’s home language and English', () => {
  expect(switchLanguages('bn', 'en')).toEqual(['bn', 'en']);
  expect(switchLanguages('bn', 'bn')).toEqual(['bn', 'en']);
});

test('before the family has a home language, the switch keeps this phone’s own', () => {
  expect(switchLanguages(null, 'mr')).toEqual(['mr', 'en']);
  expect(switchLanguages(null, 'en')).toEqual(['en']);
  expect(switchLanguages('en', 'hi')).toEqual(['en']);
});

test('reads the home language only when Potli speaks it', () => {
  expect(homeOf({language: 'hi'})).toBe('hi');
  expect(homeOf({language: 'xx'})).toBeNull();
  expect(homeOf({})).toBeNull();
  expect(homeOf(null)).toBeNull();
});

test('a phone showing another language moves to the family’s; English stays', () => {
  setLanguage('hi');
  setFamilyLanguage('mr');
  expect(language()).toBe('mr');
  setLanguage('en');
  setFamilyLanguage('bn');
  expect(language()).toBe('en');
  setLanguage('bn');
  setFamilyLanguage('en');
  expect(language()).toBe('en');
});
