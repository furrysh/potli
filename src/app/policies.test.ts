import {beforeEach, expect, test} from 'vitest';
import {POLICY, TERMS_VERSION, forgetAgreed, hasAgreed, recordAgreed} from './policies';

beforeEach(() => localStorage.clear());

test('nobody has agreed on a new phone', () => {
  expect(hasAgreed()).toBe(false);
});

test('a tick is kept, and can be taken back', () => {
  recordAgreed(Date.UTC(2026, 11, 20));
  expect(hasAgreed()).toBe(true);
  expect(JSON.parse(localStorage.getItem('potli-agreed')!)).toEqual({version: TERMS_VERSION, at: '2026-12-20T00:00:00.000Z'});
  forgetAgreed();
  expect(hasAgreed()).toBe(false);
});

test('a tick for older terms asks again', () => {
  localStorage.setItem('potli-agreed', JSON.stringify({version: '2000-01'}));
  expect(hasAgreed()).toBe(false);
});

test('the policies are Potli’s own pages, not the shared Furrysh ones', () => {
  for (const url of Object.values(POLICY)) expect(url).toMatch(/^https:\/\/furrysh\.com\/potli\/(privacy|terms|data-retention)$/);
});
