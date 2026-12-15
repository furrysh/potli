import type {Sealed} from '../crypto/aead';
import {verify} from '../crypto/keys';
import {canonical, fromB64, hash, hex} from '../crypto/sodium';
import {checkFamilyCopy} from '../logic/rollback';
import {verifyDeviceLog} from '../logic/deviceLog';
import type {DeviceEntry} from '../logic/types';
import {envelopeHash, type Envelope} from '../vault/records';
import type {Session} from '../vault/vault';
import {BUNDLES, UnreadableCopy, type FileName, type Remote} from './remote';

/**
 * The family file: the signed phone list, the family key sealed for each
 * phone, and a signed index of every entry's fingerprint with a copy number
 * that only ever goes up (review F5). Entries live in fixed bundle files
 * (review F12: names and count reveal little).
 */
export interface FamilyFile {
  format: 'potli-family/1';
  copy: number;
  deviceLog: DeviceEntry[];
  sealedKeys: Record<string, string>;
  index: Record<string, string>;
  signer: string;
  sig: string;
  /**
   * Once the family key has changed (a phone was removed): the short name of the key in
   * use, the older keys locked with it, and the signer's signature over both. Kept out of
   * `sig` so a phone still on an older Potli keeps updating until it gets the new release.
   */
  keyId?: string;
  keyring?: Sealed;
  keySig?: string;
}

interface BundleFile {
  format: 'potli-bundle/1';
  envelopes: Envelope[];
}

export type SyncResult =
  | {ok: true; received: number; sent: number; refused: number; copy: number; wrote: boolean; /** Each entry's fingerprint now in the family copy. */ index: Record<string, string>}
  | {ok: false; problem: 'older-copy' | 'bad-signature' | 'bad-device-list' | 'not-on-list' | 'unreadable'; copy?: number}
  /** The family key changed and this phone's copy of the new key is not in the family file yet: another phone puts it back. */
  | {ok: false; problem: 'waiting-key'; copy?: number};

function sortedEntries(o: Record<string, string>): Array<[string, string]> {
  return Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
}

function keyBytes(f: Pick<FamilyFile, 'copy' | 'signer'> & {keyId: string; keyring: Sealed}): Uint8Array {
  return hash(canonical(['potli-keys/1', f.copy, f.signer, f.keyId, f.keyring.n, f.keyring.c]));
}

function familyBytes(f: Omit<FamilyFile, 'sig' | 'keyId' | 'keyring' | 'keySig'>): Uint8Array {
  const logHead = f.deviceLog.length ? f.deviceLog[f.deviceLog.length - 1].hash : 'genesis';
  return hash(canonical([f.format, f.copy, f.deviceLog.length, logHead, JSON.stringify(sortedEntries(f.sealedKeys)), JSON.stringify(sortedEntries(f.index)), f.signer]));
}

export function bucketOf(id: string): number {
  return parseInt(hex(hash(id, 4)).slice(0, 8), 16) % BUNDLES;
}

/** Checks the family file's signature against its own (verified) phone list. */
export function checkFamilyFile(f: FamilyFile): 'ok' | 'bad-device-list' | 'bad-signature' {
  const log = verifyDeviceLog(f.deviceLog);
  if (!log.ok) return 'bad-device-list';
  const signer = log.active.get(f.signer);
  if (!signer) return 'bad-signature';
  const {sig, keyId, keyring, keySig, ...rest} = f;
  try {
    if (!verify(fromB64(sig), familyBytes(rest), fromB64(signer.signPublicKey))) return 'bad-signature';
    if (keyId === undefined && keyring === undefined && keySig === undefined) return 'ok';
    if (typeof keyId !== 'string' || typeof keyring?.n !== 'string' || typeof keyring?.c !== 'string' || typeof keySig !== 'string') return 'bad-signature';
    return verify(fromB64(keySig), keyBytes({copy: f.copy, signer: f.signer, keyId, keyring}), fromB64(signer.signPublicKey)) ? 'ok' : 'bad-signature';
  } catch {
    return 'bad-signature';
  }
}

function parse<T>(text: string | null): T | null {
  if (text === null) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * One round of sync: read the family copy, take every newer entry that checks
 * out, then write back anything this phone has that the copy lacks. Never
 * blocks reading on this phone: if anything fails, local data is untouched.
 * `extraSealedKeys` lets an approving phone hand the family key to a new phone.
 */
export async function syncOnce(session: Session, remote: Remote, extraSealedKeys: Record<string, string> = {}): Promise<SyncResult> {
  let text: string | null;
  try {
    text = await remote.read('family');
  } catch (e) {
    if (e instanceof UnreadableCopy) return {ok: false, problem: 'unreadable'};
    throw e;
  }
  const fam = parse<FamilyFile>(text);
  if (text !== null && !fam) return {ok: false, problem: 'unreadable'};
  let received = 0;
  let refused = 0;
  let sealedKeys: Record<string, string> = {};
  let remoteIndex: Record<string, string> = {};
  let copy = 0;
  // The family key: the newer of the copy's and this phone's (see Session.takeFamilyKey).
  let keyCheck = {write: false, resealAll: false};
  // Fingerprints of the entries actually in the bundles (the index may promise more, see below).
  const inBundles = new Set<string>();
  let untrusted = false;

  if (fam) {
    const check = checkFamilyFile(fam);
    if (check !== 'ok') return {ok: false, problem: check};
    const lastSeen = await session.lastSeenCopy();
    if (checkFamilyCopy(lastSeen, fam.copy) === 'older') return {ok: false, problem: 'older-copy', copy: fam.copy};
    // A family phone took this one out of the family (lost, sold, or Potli deleted from it).
    if (fam.deviceLog.length > session.deviceLog.length && session.removedFrom(fam.deviceLog)) return {ok: false, problem: 'not-on-list'};
    // The phone list may only grow from what this phone already trusts.
    if (fam.deviceLog.length > session.deviceLog.length && !(await session.adoptDeviceLog(fam.deviceLog))) return {ok: false, problem: 'bad-device-list'};
    if (!session.devices.has(session.identity.deviceId)) return {ok: false, problem: 'not-on-list'};
    copy = fam.copy;
    // A copy written by a removed phone, or one that carries an older or different
    // phone list, is not read: this phone writes the copy again from what it trusts.
    // Nor is its family key taken, so a removed phone cannot hand the family a key it knows.
    untrusted = !session.trustsCopy(fam.deviceLog, fam.signer);
  }
  if (fam && !untrusted) {
    const taken = await session.takeFamilyKey({sealedForMe: fam.sealedKeys[session.identity.deviceId], keyId: fam.keyId, ring: fam.keyring});
    if (taken.state === 'waiting') return {ok: false, problem: 'waiting-key', copy: fam.copy};
    keyCheck = taken;
    // Every sealed key in the copy is the old family key: each phone gets the new one.
    sealedKeys = taken.resealAll ? {} : fam.sealedKeys;
    remoteIndex = fam.index;

    const bundles = await Promise.all(Array.from({length: BUNDLES}, (_, i) => remote.read(`bundle-${i}` as FileName)));
    for (const b of bundles) {
      const bundle = parse<BundleFile>(b);
      if (b !== null && !bundle) return {ok: false, problem: 'unreadable'};
      for (const env of bundle?.envelopes ?? []) {
        inBundles.add(envelopeHash(env));
        // Only entries listed in the signed index count (stops old copies being slipped back in).
        if (remoteIndex[env.id] !== envelopeHash(env)) continue;
        const r = await session.acceptEnvelope(env);
        if (r === 'accepted') received++;
        if (r === 'refused') refused++;
      }
    }
  }

  const mine = await session.envelopes();
  const index: Record<string, string> = {};
  for (const env of mine) index[env.id] = envelopeHash(env);
  // A new phone's key is sealed again here, in case the family key changed since it was approved.
  const extra = Object.fromEntries(Object.entries(extraSealedKeys).map(([id, sealed]) => [id, session.sealedFor(id) ?? sealed]));
  const keys = {...sealedKeys, ...extra, [session.identity.deviceId]: sealedKeys[session.identity.deviceId] ?? session.sealedForMe()};
  for (const id of Object.keys(keys)) if (!session.devices.has(id)) delete keys[id];
  // A phone on the list without its key (lost when two phones wrote at once) would
  // wait for ever to join: every family phone puts it back.
  for (const id of session.devices.keys()) {
    if (keys[id]) continue;
    const sealed = session.sealedFor(id);
    if (sealed) keys[id] = sealed;
  }

  const changed =
    !fam ||
    untrusted ||
    fam.deviceLog.length !== session.deviceLog.length ||
    // Two phones writing at once can leave an index that lists a change its bundle lacks;
    // then every phone would skip that change for good. Write the bundles again to mend it.
    Object.values(index).some(h => !inBundles.has(h)) ||
    sortedEntries(index).join() !== sortedEntries(remoteIndex).join() ||
    sortedEntries(keys).join() !== sortedEntries(sealedKeys).join() ||
    keyCheck.write ||
    (!!fam && session.keyChanged && fam.keyId !== session.keyId());
  let sent = 0;
  if (changed) {
    const byBucket: Envelope[][] = Array.from({length: BUNDLES}, () => []);
    for (const env of mine) byBucket[bucketOf(env.id)].push(env);
    sent = mine.filter(e => remoteIndex[e.id] !== index[e.id]).length;
    const parts: Partial<Record<FileName, string>> = {};
    for (let i = 0; i < BUNDLES; i++) parts[`bundle-${i}` as FileName] = JSON.stringify({format: 'potli-bundle/1', envelopes: byBucket[i]} satisfies BundleFile);
    const next: Omit<FamilyFile, 'sig'> = {format: 'potli-family/1', copy: copy + 1, deviceLog: session.deviceLog, sealedKeys: keys, index, signer: session.identity.deviceId};
    let file: FamilyFile = {...next, sig: session.signAsDevice(familyBytes(next))};
    if (session.keyChanged) {
      const keyId = session.keyId();
      const keyring = session.keyRing();
      file = {...file, keyId, keyring, keySig: session.signAsDevice(keyBytes({copy: next.copy, signer: next.signer, keyId, keyring}))};
    }
    parts.family = JSON.stringify(file);
    if (remote.writeMany) await remote.writeMany(parts);
    else {
      // Separate files (older families): bundles first, then the family file that vouches for them.
      for (let i = 0; i < BUNDLES; i++) await remote.write(`bundle-${i}` as FileName, parts[`bundle-${i}` as FileName]!);
      await remote.write('family', parts.family);
    }
    copy = copy + 1;
  }
  await session.setLastSeenCopy(copy);
  return {ok: true, received, sent, refused, copy, wrote: changed, index};
}
