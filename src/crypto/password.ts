import {argon2id} from 'hash-wasm';

/**
 * Master password → key with Argon2id at 64 MiB (security review F3), so a
 * thief guessing passwords gets only a few tries per second per computer.
 * The password is only the fallback: fingerprint (passkey PRF) is the main lock.
 */
export interface PasswordParams {
  salt: string; // base64url, 16 bytes
  memoryKiB: number;
  iterations: number;
}

export const DEFAULT_MEMORY_KIB = 64 * 1024;
export const DEFAULT_ITERATIONS = 3;

export async function passwordKey(password: string, salt: Uint8Array, memoryKiB = DEFAULT_MEMORY_KIB, iterations = DEFAULT_ITERATIONS): Promise<Uint8Array> {
  return argon2id({
    password: cleanPassword(password),
    salt,
    parallelism: 1,
    iterations,
    memorySize: memoryKiB,
    hashLength: 32,
    outputType: 'binary',
  });
}

/** "Lotus  kettle Rain mango " and "lotus kettle rain mango" are the same password. */
export function cleanPassword(password: string): string {
  return password.normalize('NFC').trim().toLowerCase().split(/\s+/).join(' ');
}

const EXAMPLE = 'lotus kettle rain mango';

/**
 * At least four different real words, or 16 characters that are not mostly the
 * same few: easy to remember, slow to guess. Someone who copies a phone's storage
 * can guess passwords on their own computers without the three-try limit
 * (security audit finding 9), so "a a a a", "1111111111111111" and the example
 * itself are refused.
 */
export function passwordProblem(password: string): string | null {
  const p = cleanPassword(password);
  if (p === EXAMPLE) return 'Use at least four words, for example: lotus kettle rain mango (but choose your own).';
  const words = new Set(p.split(' ').filter(w => [...w].length >= 2));
  if (words.size >= 4 || ([...p].length >= 16 && new Set(p.replace(/ /g, '')).size >= 8)) return null;
  return 'Use at least four words, for example: lotus kettle rain mango (but choose your own).';
}
