import {b64, fromB64, hash, random, sodium, utf8} from './sodium';

/**
 * The Family Recovery Sheet's code (architecture plan, "When most of the family is
 * lost at once"). 20 random bytes, written as 32 letters and digits in 8 groups of 4,
 * with no I, L, O or U so nothing reads two ways. The code is never kept anywhere but
 * on the paper: Potli keeps only the lock it makes (a public key), and seals the
 * heir's copy to that lock.
 */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_BYTES = 20;
export const CODE_LENGTH = 32;
/** What the sheet's QR code holds, so a scan can tell it apart from an invite code. */
const QR_PREFIX = 'potli-recovery:1:';

export function newRecoveryCode(): string {
  return encode(random(CODE_BYTES));
}

function encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = ((value << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

function decode(code: string): Uint8Array | null {
  if (code.length !== CODE_LENGTH) return null;
  const out = new Uint8Array(CODE_BYTES);
  let bits = 0;
  let value = 0;
  let i = 0;
  for (const ch of code) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    value = ((value << 5) | v) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      out[i++] = (value >>> (bits - 8)) & 255;
      bits -= 8;
    }
  }
  return out;
}

/** "ABCD EFGH …" as printed: 8 groups of 4. */
export function groupCode(code: string): string {
  return code.replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * A sheet's QR code can be a link (Kshitij, 14 Dec): any phone camera opens it, and
 * Potli downloads the family's locked copy from Google Drive and opens it with the
 * code, with no Google account and no file to find. The code sits after the # so it
 * is never sent to any website; the file id beside it opens nothing by itself.
 */
const LINK_MARK = '#recover=';
const FILE_ID = /^[A-Za-z0-9_-]{10,100}$/;

/** What a sheet's QR code or link holds: the code, and the copy's Drive file when there is a link. */
export function readRecoveryQr(input: string): {code: string; file?: string} | null {
  const text = input.trim();
  const at = text.indexOf(LINK_MARK);
  if (at >= 0) {
    const [code, file] = text.slice(at + LINK_MARK.length).split('.');
    const clean = cleanRecoveryCode(code ?? '');
    if (!clean) return null;
    return file && FILE_ID.test(file) ? {code: clean, file} : {code: clean};
  }
  const clean = cleanRecoveryCode(text);
  return clean ? {code: clean} : null;
}

/**
 * A typed or scanned code, cleaned: spaces and dashes go, small letters count, and
 * O, I and L are read as 0, 1 and 1. Null if it is not 32 of the right characters.
 */
export function cleanRecoveryCode(input: string): string | null {
  if (input.includes(LINK_MARK)) return readRecoveryQr(input)?.code ?? null;
  const s = input.trim().startsWith(QR_PREFIX) ? input.trim().slice(QR_PREFIX.length) : input;
  const code = s
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  return decode(code) ? code : null;
}

/** The QR code's text: a link to this Potli (`site`) when the family's copy has one, else the code alone. */
export function recoveryQrText(code: string, link?: {site: string; file: string}): string {
  return link ? `${link.site}${LINK_MARK}${code}.${link.file}` : QR_PREFIX + code;
}

/** True for what a scan of the sheet's QR code gives (older sheets hold the code alone). */
export function isRecoveryQr(text: string): boolean {
  const t = text.trim();
  return (t.startsWith(QR_PREFIX) || t.includes(LINK_MARK)) && readRecoveryQr(t) !== null;
}

/** The lock and key the code stands for. The same code always gives the same pair. */
export function recoveryKeyPair(code: string): {publicKey: Uint8Array; privateKey: Uint8Array} {
  const bytes = decode(code);
  if (!bytes) throw new Error('Not a recovery code');
  const seed = hash(utf8('potli/recovery/v1'), 32, bytes);
  const pair = sodium.crypto_box_seed_keypair(seed);
  sodium.memzero(seed);
  sodium.memzero(bytes);
  return {publicKey: pair.publicKey, privateKey: pair.privateKey};
}

/** The public lock for a code, as kept in the family's signed records. */
export function recoveryPublicKey(code: string): string {
  const pair = recoveryKeyPair(code);
  sodium.memzero(pair.privateKey);
  return b64(pair.publicKey);
}

/** Seals a key so only the code's own key opens it. */
export function sealToRecovery(key: Uint8Array, publicKey: string): string {
  return b64(sodium.crypto_box_seal(key, fromB64(publicKey)));
}

/** Opens what was sealed to the code's lock; throws if the code does not fit. */
export function openWithRecovery(sealed: string, code: string): Uint8Array {
  const pair = recoveryKeyPair(code);
  try {
    return sodium.crypto_box_seal_open(fromB64(sealed), pair.publicKey, pair.privateKey);
  } finally {
    sodium.memzero(pair.privateKey);
  }
}
