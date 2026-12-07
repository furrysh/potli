// @vitest-environment node
import {beforeAll, describe, expect, it} from 'vitest';
import {deviceIdentity, newSecret, type DeviceIdentity} from '../crypto/keys';
import {b64, cryptoReady} from '../crypto/sodium';
import {appendEntry, verifyDeviceLog, type NewEntry} from './deviceLog';
import type {DeviceEntry} from './types';

let pixel: DeviceIdentity, iphone: DeviceIdentity, evil: DeviceIdentity;
beforeAll(async () => {
  await cryptoReady();
  [pixel, iphone, evil] = [deviceIdentity(newSecret()), deviceIdentity(newSecret()), deviceIdentity(newSecret())];
});

const add = (d: DeviceIdentity, name: string, memberId: string, action: 'add' | 'remove' = 'add'): NewEntry => ({
  deviceId: d.deviceId, deviceName: name, memberId, action, signPublicKey: b64(d.signPublicKey), boxPublicKey: b64(d.boxPublicKey),
  checkedInPerson: action === 'add', when: '2026-12-07T10:00:00Z',
});

function sampleLog(): DeviceEntry[] {
  let log: DeviceEntry[] = [];
  log = appendEntry(log, add(pixel, "Dad's Pixel", 'dad'), pixel);
  log = appendEntry(log, add(iphone, "Mom's iPhone", 'mom'), pixel);
  return log;
}

describe('verifyDeviceLog (signed, review F4)', () => {
  it('accepts a chain where every device was signed for by an earlier one', () => {
    const r = verifyDeviceLog(sampleLog());
    expect(r.ok).toBe(true);
    expect([...r.active.keys()]).toEqual([pixel.deviceId, iphone.deviceId]);
  });
  it('rejects a device slipped in by someone with Drive access (not signed by a family device)', () => {
    const log = appendEntry(sampleLog(), add(evil, 'Unknown laptop', 'mom'), evil);
    expect(verifyDeviceLog(log)).toMatchObject({ok: false, badIndex: 2});
  });
  it('rejects a forged approver name (signature does not match)', () => {
    const log = appendEntry(sampleLog(), add(evil, 'Unknown laptop', 'mom'), evil);
    log[2] = {...log[2], approvedBy: pixel.deviceId};
    expect(verifyDeviceLog(log).ok).toBe(false);
  });
  it('rejects an edited entry (broken hash chain)', () => {
    const log = sampleLog();
    log[1] = {...log[1], deviceName: 'Changed'};
    expect(verifyDeviceLog(log)).toMatchObject({ok: false, badIndex: 1});
  });
  it('rejects swapped-in public keys', () => {
    const log = sampleLog();
    log[1] = {...log[1], boxPublicKey: b64(evil.boxPublicKey)};
    expect(verifyDeviceLog(log).ok).toBe(false);
  });
  it('a removed device can no longer approve', () => {
    let log = appendEntry(sampleLog(), add(pixel, "Dad's Pixel", 'dad', 'remove'), iphone);
    log = appendEntry(log, add(evil, 'Tablet', 'dad'), pixel);
    expect(verifyDeviceLog(log)).toMatchObject({ok: false, badIndex: 3});
  });
});
