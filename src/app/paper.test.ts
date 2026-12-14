import {describe, expect, it} from 'vitest';
import {pagesFor} from './paper';

describe('pagesFor (A4 sheets for the printed lists)', () => {
  it('keeps every entry whole and starts a new sheet when the next one does not fit', () => {
    // A 1000 px sheet with a 100 px heading and 20 px gaps leaves 880 px for entries.
    expect(pagesFor(100, [400, 400, 300, 500], 20, 1000)).toEqual([[0, 1], [2, 3]]);
  });

  it('fills a sheet exactly to its end', () => {
    expect(pagesFor(100, [430, 430, 10], 20, 1000)).toEqual([[0, 1], [2]]);
  });

  it('gives an entry taller than a sheet its own sheet, at full size', () => {
    expect(pagesFor(100, [200, 1500, 200], 20, 1000)).toEqual([[0], [1], [2]]);
  });

  it('makes no sheets for no entries', () => {
    expect(pagesFor(100, [], 20, 1000)).toEqual([]);
  });
});
