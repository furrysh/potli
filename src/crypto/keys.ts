import {open, seal, type Sealed} from './aead';
import {b64, fromB64, fromUtf8, hash, random, sodium, utf8} from './sodium';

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

/**
 * Removing a phone gives the family a new family key (architecture plan: "the family
 * key is changed, so the lost device can never open new data"). Entries made before
 * stay locked with the key of their day, so every family phone keeps the older keys:
 * on the phone in its own locked file, and in the family copy as the key ring, locked
 * with the newest key. A removed phone never gets the newest key, so it opens nothing
 * new, and the ring with it.
 */

/** A short name for a family key, so phones can tell which key the family copy uses. Says nothing about the key. */
export function familyKeyId(familyKey: Uint8Array): string {
  return b64(hash(utf8('potli/family-key-id/v1'), 16, familyKey));
}

const RING = 'potli/keyring/v1';

/** The older family keys, locked with the newest one (its own sub-key). */
export function sealKeyRing(familyKey: Uint8Array, older: Uint8Array[]): Sealed {
  const k = subkey(familyKey, 4, 'PotliFam');
  try {
    return seal(k, utf8(JSON.stringify(older.map(b64))), RING);
  } finally {
    sodium.memzero(k);
  }
}

/** Throws if the ring was not locked with this key. */
export function openKeyRing(familyKey: Uint8Array, ring: Sealed): Uint8Array[] {
  const k = subkey(familyKey, 4, 'PotliFam');
  try {
    const list = JSON.parse(fromUtf8(open(k, ring, RING))) as unknown;
    if (!Array.isArray(list)) throw new Error('Not a key ring');
    return list.filter((x): x is string => typeof x === 'string').map(fromB64).filter(x => x.length === KEY_BYTES);
  } finally {
    sodium.memzero(k);
  }
}

/** The older keys as this phone keeps them: sealed to its own box key, like the family key itself. */
export function sealKeysFor(keys: Uint8Array[], deviceBoxPublicKey: Uint8Array): string {
  return b64(sodium.crypto_box_seal(utf8(JSON.stringify(keys.map(b64))), deviceBoxPublicKey));
}

export function openKeysFor(sealed: string, id: DeviceIdentity): Uint8Array[] {
  const list = JSON.parse(fromUtf8(sodium.crypto_box_seal_open(fromB64(sealed), id.boxPublicKey, id.boxSecretKey))) as unknown;
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').map(fromB64).filter(x => x.length === KEY_BYTES) : [];
}

export function sameKey(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && sodium.memcmp(a, b);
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
