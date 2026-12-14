import {open, seal, type Sealed} from '../crypto/aead';
import {sign, verify, type DeviceIdentity} from '../crypto/keys';
import {canonical, fromB64, fromUtf8, hash, hex, utf8} from '../crypto/sodium';
import type {ActiveDevice} from '../logic/deviceLog';
import {identityKey} from '../logic/duplicates';
import type {Item} from '../logic/types';

export type RecordKind = 'item' | 'members' | 'family';

/**
 * One locked entry as it is stored on the phone and (later) in Drive. Only the
 * id, version, author device and duplicate fingerprint are visible; the
 * contents are locked with the family's record key.
 */
export interface Envelope {
  kind: RecordKind;
  id: string;
  version: number;
  author: string; // deviceId
  blind: string | null; // duplicate-check fingerprint (review F11)
  at: string; // ISO time of the change
  box: Sealed;
  sig: string; // Ed25519 by the author device
}

function context(e: Pick<Envelope, 'kind' | 'id' | 'version' | 'author' | 'blind' | 'at'>): string {
  return fromUtf8(canonical(['potli/record/v1', e.kind, e.id, e.version, e.author, e.blind, e.at]));
}

function signedBytes(e: Omit<Envelope, 'sig'>): Uint8Array {
  return hash(canonical([context(e), e.box.n, e.box.c]));
}

/** Fingerprint of an entry's identity, made with the blind key, never the family key (F11). */
export function blindIndex(identity: string | null, blindKey: Uint8Array): string | null {
  return identity === null ? null : hex(hash(utf8(identity), 32, blindKey));
}

export function sealRecord(args: {
  kind: RecordKind;
  id: string;
  version: number;
  body: unknown;
  recordKey: Uint8Array;
  blindKey: Uint8Array;
  device: DeviceIdentity;
  at?: string;
}): Envelope {
  const blind = args.kind === 'item' ? blindIndex(identityKey(args.body as Item), args.blindKey) : null;
  const head = {kind: args.kind, id: args.id, version: args.version, author: args.device.deviceId, blind, at: args.at ?? new Date().toISOString()};
  const box = seal(args.recordKey, utf8(JSON.stringify(args.body)), context(head));
  const unsigned = {...head, box};
  return {...unsigned, sig: sign(signedBytes(unsigned), args.device)};
}

export type Opened<T> = {ok: true; body: T; authorMember: string} | {ok: false; reason: 'unknown-device' | 'bad-signature' | 'cannot-open'};

/**
 * Checks the author's signature against the family's signed device list, then
 * opens the box. Anything that fails is refused, never shown. With several record
 * keys (the family key changed when a phone was removed), the newest is tried first:
 * an entry stays locked with the key of the day it was made.
 */
export function openRecord<T>(e: Envelope, recordKeys: Uint8Array | Uint8Array[], devices: Map<string, ActiveDevice>): Opened<T> {
  const author = devices.get(e.author);
  if (!author) return {ok: false, reason: 'unknown-device'};
  const {sig, ...unsigned} = e;
  let good = false;
  try {
    good = verify(fromB64(sig), signedBytes(unsigned), fromB64(author.signPublicKey));
  } catch {
    good = false;
  }
  if (!good) return {ok: false, reason: 'bad-signature'};
  for (const key of Array.isArray(recordKeys) ? recordKeys : [recordKeys]) {
    let plain: Uint8Array;
    try {
      plain = open(key, e.box, context(e));
    } catch {
      continue;
    }
    try {
      return {ok: true, body: JSON.parse(fromUtf8(plain)) as T, authorMember: author.memberId};
    } catch {
      return {ok: false, reason: 'cannot-open'};
    }
  }
  return {ok: false, reason: 'cannot-open'};
}

/**
 * Which of two copies of the same entry wins: the higher version; for the
 * same version (one member editing on two phones while offline), the later
 * change, then a fixed tie-break so every phone picks the same one.
 */
export function isNewer(a: Envelope, b: Envelope): boolean {
  if (a.version !== b.version) return a.version > b.version;
  if (a.at !== b.at) return a.at > b.at;
  return a.sig > b.sig;
}

/** Short fingerprint of a whole envelope, listed in the signed family index (F5). */
export function envelopeHash(e: Envelope): string {
  return hex(hash(canonical([e.kind, e.id, e.version, e.author, e.blind, e.at, e.box.n, e.box.c, e.sig]), 16));
}
