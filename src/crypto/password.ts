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

/** At least four words or 16 characters: easy to remember, slow to guess. */
export function passwordProblem(password: string): string | null {
  const p = cleanPassword(password);
  const words = p.split(' ').filter(Boolean);
  if (words.length >= 4 || p.length >= 16) return null;
  return 'Use at least four words, for example: lotus kettle rain mango (but choose your own).';
}
