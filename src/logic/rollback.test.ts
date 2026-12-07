import {describe, expect, it} from 'vitest';
import {checkFamilyCopy} from './rollback';

describe('checkFamilyCopy', () => {
  it('refuses a copy older than the newest one this phone has seen', () => {
    expect(checkFamilyCopy(128, 127)).toBe('older');
  });
  it('accepts the same or a newer copy', () => {
    expect(checkFamilyCopy(128, 128)).toBe('accept');
    expect(checkFamilyCopy(128, 130)).toBe('accept');
  });
});
