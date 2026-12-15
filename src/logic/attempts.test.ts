import {describe, expect, it} from 'vitest';
import {attemptState, MAX_PASSWORD_TRIES, waitAfter} from './attempts';

describe('wrong password attempts', () => {
  it('allows three tries', () => expect(MAX_PASSWORD_TRIES).toBe(3));
  it('warns after the first, gives the last warning after the second, erases on the third', () => {
    expect(attemptState(0)).toBe('ok');
    expect(attemptState(1)).toBe('warn');
    expect(attemptState(2)).toBe('last');
    expect(attemptState(3)).toBe('erased');
  });
  it('with no safe copy, waits longer each time instead of erasing', () => {
    expect(waitAfter(2)).toBe(0);
    expect(waitAfter(3)).toBe(60_000);
    expect(waitAfter(4)).toBe(10 * 60_000);
    expect(waitAfter(5)).toBe(60 * 60_000);
    expect(waitAfter(9)).toBe(60 * 60_000);
  });
});
