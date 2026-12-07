import {b64, fromB64, random, sodium, utf8} from './sodium';

/** A locked box: XChaCha20-Poly1305 with a random 192-bit nonce. */
export interface Sealed {
  n: string; // nonce
  c: string; // ciphertext + tag
}

/**
 * `context` is bound into the encryption as associated data (review F5): a
 * box opened with a different context (another record id, an older version,
 * another purpose) fails instead of silently succeeding.
 */
export function seal(key: Uint8Array, plaintext: Uint8Array, context: string): Sealed {
  const nonce = random(sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES);
  const c = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(plaintext, utf8(context), null, nonce, key);
  return {n: b64(nonce), c: b64(c)};
}

/** Throws if the key, context or contents are wrong. */
export function open(key: Uint8Array, box: Sealed, context: string): Uint8Array {
  return sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, fromB64(box.c), utf8(context), fromB64(box.n), key);
}
