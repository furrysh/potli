import {describe, expect, it} from 'vitest';
import {sixWords} from './sixWords';

describe('sixWords', () => {
  it('gives the same six words on both phones for the same invite secret', () => {
    const secret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sixWords(secret)).toEqual(sixWords(new Uint8Array(secret)));
    expect(sixWords(secret)).toHaveLength(6);
  });
  it('differs for a different secret', () => {
    expect(sixWords(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).not.toEqual(sixWords(new Uint8Array([8, 7, 6, 5, 4, 3, 2, 1])));
  });
});
