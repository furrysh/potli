import {describe, expect, it} from 'vitest';
import {normaliseNumber, normaliseSite, normaliseText} from './normalise';

describe('normaliseSite', () => {
  it('strips scheme, www, path and case', () => {
    expect(normaliseSite('https://www.HDFCbank.com/login')).toBe('hdfcbank.com');
    expect(normaliseSite('hdfcbank.com')).toBe('hdfcbank.com');
    expect(normaliseSite('  HTTP://m.Amazon.in/?ref=x ')).toBe('amazon.in');
  });
  it('maps known aliases to one site', () => {
    expect(normaliseSite('netbanking.hdfcbank.com')).toBe('hdfcbank.com');
    expect(normaliseSite('onlinesbi.sbi')).toBe('sbi.co.in');
  });
});

describe('normaliseNumber', () => {
  it('removes spaces, dashes, leading zeros and upper-cases', () => {
    expect(normaliseNumber(' 00 12-34 ab')).toBe('1234AB');
    expect(normaliseNumber('0000')).toBe('0');
  });
});

describe('normaliseText', () => {
  it('lower-cases and trims', () => {
    expect(normaliseText('  Mom@Example.COM ')).toBe('mom@example.com');
  });
});
