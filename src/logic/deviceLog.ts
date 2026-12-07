import {mockHash} from './hash';
import type {DeviceEntry} from './types';

type NewEntry = Omit<DeviceEntry, 'index' | 'prevHash' | 'hash'>;

function entryHash(e: Omit<DeviceEntry, 'hash'>): string {
  return mockHash(
    [e.index, e.deviceId, e.deviceName, e.memberId, e.action, e.approvedBy ?? '-', e.checkedInPerson, e.prevHash, e.when].join('|'),
  );
}

export function appendEntry(log: DeviceEntry[], e: NewEntry): DeviceEntry[] {
  const prevHash = log.length ? log[log.length - 1].hash : 'genesis';
  const partial = {...e, index: log.length, prevHash};
  return [...log, {...partial, hash: entryHash(partial)}];
}

/**
 * Review F4: every entry must chain to the one before and be approved by a
 * device that is in the family at that point. Only the first entry may have
 * no approver. (Real app: approvedBy is an Ed25519 signature check.)
 */
export function verifyDeviceLog(log: DeviceEntry[]): {ok: true} | {ok: false; badIndex: number} {
  const active = new Set<string>();
  for (let i = 0; i < log.length; i++) {
    const e = log[i];
    const expectedPrev = i === 0 ? 'genesis' : log[i - 1].hash;
    const {hash, ...rest} = e;
    if (e.index !== i || e.prevHash !== expectedPrev || entryHash(rest) !== hash) return {ok: false, badIndex: i};
    if (i === 0) {
      if (e.approvedBy !== null || e.action !== 'add') return {ok: false, badIndex: i};
    } else if (e.approvedBy === null || !active.has(e.approvedBy)) {
      return {ok: false, badIndex: i};
    }
    if (e.action === 'add') active.add(e.deviceId);
    else active.delete(e.deviceId);
  }
  return {ok: true};
}
