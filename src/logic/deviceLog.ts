import {deviceIdFor, sign, verify, type DeviceIdentity} from '../crypto/keys';
import {b64, canonical, fromB64, hash} from '../crypto/sodium';
import type {DeviceEntry} from './types';

export type NewEntry = Omit<DeviceEntry, 'index' | 'prevHash' | 'hash' | 'sig' | 'approvedBy'>;

const GENESIS = 'genesis';

function entryHash(e: Omit<DeviceEntry, 'hash' | 'sig'>): string {
  return b64(
    hash(
      canonical([
        'potli/device-log/v1', e.index, e.deviceId, e.deviceName, e.memberId, e.action,
        e.signPublicKey, e.boxPublicKey, e.approvedBy, e.checkedInPerson, e.prevHash, e.when,
      ]),
    ),
  );
}

/**
 * Adds a signed entry. `signer` is the existing family device approving it;
 * for the very first device of a family it is that device itself.
 */
export function appendEntry(log: DeviceEntry[], e: NewEntry, signer: DeviceIdentity): DeviceEntry[] {
  const prevHash = log.length ? log[log.length - 1].hash : GENESIS;
  const partial = {...e, index: log.length, prevHash, approvedBy: log.length ? signer.deviceId : null};
  const h = entryHash(partial);
  return [...log, {...partial, hash: h, sig: sign(fromB64(h), signer)}];
}

export interface ActiveDevice {
  deviceId: string;
  deviceName: string;
  memberId: string;
  signPublicKey: string;
  boxPublicKey: string;
}

/**
 * `active`: the phones in the family now. `known`: every phone that was ever in
 * it, so entries a removed phone made while it was in the family still open.
 * (A removed phone cannot add new ones: the family index must be signed by an
 * active phone.)
 */
export type LogCheck =
  | {ok: true; active: Map<string, ActiveDevice>; known: Map<string, ActiveDevice>}
  | {ok: false; badIndex: number; active: Map<string, ActiveDevice>; known: Map<string, ActiveDevice>};

/**
 * Review F4: every entry must chain to the one before and carry a valid
 * signature from a device that was in the family at that point. Only the first
 * entry may sign itself. Someone who can write to the shared Drive folder but
 * holds no family device cannot add a device. `active` holds the devices
 * trusted up to the first bad entry.
 */
export function verifyDeviceLog(log: DeviceEntry[]): LogCheck {
  const active = new Map<string, ActiveDevice>();
  const known = new Map<string, ActiveDevice>();
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    const bad = {ok: false as const, badIndex: i, active, known};
    const expectedPrev = i === 0 ? GENESIS : log[i - 1].hash;
    const {hash: h, sig, ...rest} = e;
    if (e.index !== i || e.prevHash !== expectedPrev || entryHash(rest) !== h) return bad;
    let signerKey: string;
    try {
      if (deviceIdFor(fromB64(e.signPublicKey)) !== e.deviceId) return bad;
      if (i === 0) {
        if (e.approvedBy !== null || e.action !== 'add') return bad;
        signerKey = e.signPublicKey;
      } else {
        const approver = e.approvedBy === null ? undefined : active.get(e.approvedBy);
        if (!approver) return bad;
        signerKey = approver.signPublicKey;
      }
      if (!verify(fromB64(sig), fromB64(h), fromB64(signerKey))) return bad;
    } catch {
      return bad;
    }
    if (e.action === 'add') {
      // A phone, once removed, never comes back under the same keys: it joins afresh.
      if (known.has(e.deviceId)) return bad;
      const d = {deviceId: e.deviceId, deviceName: e.deviceName, memberId: e.memberId, signPublicKey: e.signPublicKey, boxPublicKey: e.boxPublicKey};
      active.set(e.deviceId, d);
      known.set(e.deviceId, d);
    } else {
      // Only a phone in the family now can be removed, with the keys it was added with.
      const d = active.get(e.deviceId);
      if (!d || d.signPublicKey !== e.signPublicKey || d.boxPublicKey !== e.boxPublicKey || d.memberId !== e.memberId) return bad;
      active.delete(e.deviceId);
    }
  }
  return {ok: true, active, known};
}
