import sodium from 'libsodium-wrappers';

/**
 * libsodium (ISC licence) does every piece of cryptography in Potli: no
 * home-made crypto (security review: "Proven building blocks").
 * Call `await cryptoReady()` once before using anything in src/crypto.
 */
export async function cryptoReady(): Promise<void> {
  await sodium.ready;
}

export {sodium};

export const utf8 = (s: string): Uint8Array => sodium.from_string(s);
export const fromUtf8 = (b: Uint8Array): string => sodium.to_string(b);
export const b64 = (b: Uint8Array): string => sodium.to_base64(b, sodium.base64_variants.URLSAFE_NO_PADDING);
export const fromB64 = (s: string): Uint8Array => sodium.from_base64(s, sodium.base64_variants.URLSAFE_NO_PADDING);
export const hex = (b: Uint8Array): string => sodium.to_hex(b);
export const random = (n: number): Uint8Array => sodium.randombytes_buf(n);

/** BLAKE2b, optionally keyed. */
export function hash(data: Uint8Array | string, length = 32, key?: Uint8Array): Uint8Array {
  return sodium.crypto_generichash(length, typeof data === 'string' ? utf8(data) : data, key ?? null);
}

/** Overwrites a secret in memory once it is no longer needed (review F13). */
export function wipe(...buffers: Array<Uint8Array | undefined>): void {
  for (const b of buffers) if (b) sodium.memzero(b);
}

/** Domain-separated canonical encoding for anything that is hashed or signed. */
export function canonical(parts: Array<string | number | boolean | null>): Uint8Array {
  return utf8(JSON.stringify(parts));
}
