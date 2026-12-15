import {b64, hash, random, sodium} from './sodium';

/**
 * Key design (security review, "Recommended key design"):
 *
 *   fingerprint (passkey PRF) or master password
 *     → unlocks this device's own secret (never leaves the device)
 *       → device signing key (Ed25519) and device box key (X25519)
 *         → opens the family key (sealed to the device box key)
 *           → record key (locks entries) + blind key (duplicate checks only, F11)
 */

export const KEY_BYTES = 32;

export interface DeviceIdentity {
  deviceId: string;
  signPublicKey: Uint8Array;
  signSecretKey: Uint8Array;
  boxPublicKey: Uint8Array;
  boxSecretKey: Uint8Array;
}

export function newSecret(): Uint8Array {
  return random(KEY_BYTES);
}

/** Separate keys for separate jobs: each sub-key comes from its own context. */
function subkey(master: Uint8Array, id: number, context: string): Uint8Array {
  return sodium.crypto_kdf_derive_from_key(KEY_BYTES, id, context, master);
}

export function deviceIdentity(deviceSecret: Uint8Array): DeviceIdentity {
  const signSeed = subkey(deviceSecret, 1, 'PotliDev');
  const boxSeed = subkey(deviceSecret, 2, 'PotliDev');
  const sign = sodium.crypto_sign_seed_keypair(signSeed);
  const box = sodium.crypto_box_seed_keypair(boxSeed);
  sodium.memzero(signSeed);
  sodium.memzero(boxSeed);
  return {
    deviceId: deviceIdFor(sign.publicKey),
    signPublicKey: sign.publicKey,
    signSecretKey: sign.privateKey,
    boxPublicKey: box.publicKey,
    boxSecretKey: box.privateKey,
  };
}

export function deviceIdFor(signPublicKey: Uint8Array): string {
  return b64(hash(signPublicKey, 16));
}

export interface FamilyKeys {
  /** Locks and unlocks every entry. */
  recordKey: Uint8Array;
  /** Only for duplicate-check fingerprints stored beside entries (review F11). */
  blindKey: Uint8Array;
}

export function familyKeys(familyKey: Uint8Array): FamilyKeys {
  return {recordKey: subkey(familyKey, 1, 'PotliFam'), blindKey: subkey(familyKey, 2, 'PotliFam')};
}

/**
 * The key of the heir's copy (Family Recovery Sheet): the family register and the
 * papers' keys, never PINs or passwords. Every family phone works it out from the
 * family key and the sheet's public lock, so each sheet has a key of its own: once a
 * new sheet is printed, someone who kept an old paper and an old copy still cannot
 * open the new copy (the copy is reachable by a link, Kshitij, 14 Dec). The sheet's
 * code opens it, and nothing else.
 */
export function heirKeyFrom(familyKey: Uint8Array, sheetLock: string): Uint8Array {
  const base = subkey(familyKey, 3, 'PotliFam');
  try {
    return hash(`potli/heir/sheet/${sheetLock}`, 32, base);
  } finally {
    sodium.memzero(base);
  }
}

/** The family key, locked so only one device (its box key) can open it. */
export function sealFamilyKeyFor(familyKey: Uint8Array, deviceBoxPublicKey: Uint8Array): string {
  return b64(sodium.crypto_box_seal(familyKey, deviceBoxPublicKey));
}

export function openFamilyKey(sealed: Uint8Array, id: DeviceIdentity): Uint8Array {
  return sodium.crypto_box_seal_open(sealed, id.boxPublicKey, id.boxSecretKey);
}

export function sign(message: Uint8Array, id: DeviceIdentity): string {
  return b64(sodium.crypto_sign_detached(message, id.signSecretKey));
}

export function verify(signature: Uint8Array, message: Uint8Array, signPublicKey: Uint8Array): boolean {
  try {
    return sodium.crypto_sign_verify_detached(signature, message, signPublicKey);
  } catch {
    return false;
  }
}
