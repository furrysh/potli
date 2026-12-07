// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {cryptoReady} from '../crypto/sodium';
import {sixWords} from './sixWords';

beforeAll(cryptoReady);

describe('sixWords', () => {
  it('gives the same six words on both phones for the same invite', () => {
    const secret = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sixWords(secret, 'a', 'b')).toEqual(sixWords(new Uint8Array(secret), 'a', 'b'));
    expect(sixWords(secret, 'a', 'b')).toHaveLength(6);
  });
  it('differs for a different secret or a swapped device key', () => {
    const s = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(sixWords(s, 'a', 'b')).not.toEqual(sixWords(new Uint8Array([8, 7, 6, 5, 4, 3, 2, 1]), 'a', 'b'));
    expect(sixWords(s, 'a', 'b')).not.toEqual(sixWords(s, 'a', 'evil'));
  });
});
