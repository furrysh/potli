import {describe, expect, it} from 'vitest';
import {attemptState, MAX_PASSWORD_TRIES} from './attempts';

describe('wrong password attempts', () => {
  it('allows three tries', () => expect(MAX_PASSWORD_TRIES).toBe(3));
  it('warns after the first, gives the last warning after the second, erases on the third', () => {
    expect(attemptState(0)).toBe('ok');
    expect(attemptState(1)).toBe('warn');
    expect(attemptState(2)).toBe('last');
    expect(attemptState(3)).toBe('erased');
  });
});
