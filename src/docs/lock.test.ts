// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import {lockDoc, readShelf, shelfOf, unlockDoc} from './lock';

beforeAll(cryptoReady);
const page = 'data:image/jpeg;base64,QUJDRA==';

describe('documents', () => {
  it('locks pages with their own key and opens them again', () => {
    const {ref, sealed} = lockDoc('Aadhaar card', [page, page]);
    expect(ref.pages).toBe(2);
    expect(JSON.stringify(sealed)).not.toContain('QUJDRA');
    expect(unlockDoc(ref, sealed)).toEqual([page, page]);
  });

  it('refuses a swapped document or a wrong key', () => {
    const a = lockDoc('A', [page]);
    const b = lockDoc('B', [page]);
    expect(() => unlockDoc(a.ref, b.sealed)).toThrow();
    expect(() => unlockDoc({...a.ref, key: b.ref.key}, a.sealed)).toThrow();
  });

  it('accepts only small pictures as pages', () => {
    expect(() => lockDoc('x', ['javascript:alert(1)'])).toThrow();
    expect(() => lockDoc('x', [])).toThrow();
  });

  it('spreads documents over the shelves and reads damaged shelves as empty', () => {
    const shelves = new Set(Array.from({length: 40}, () => shelfOf(lockDoc('x', [page]).ref.id, 4)));
    expect(shelfOf(lockDoc('x', [page]).ref.id)).toBe(0);
    expect(shelves.size).toBeGreaterThan(1);
    expect([...shelves].every(s => s >= 0 && s < 4)).toBe(true);
    expect(readShelf('not json').docs).toEqual({});
  });
});
