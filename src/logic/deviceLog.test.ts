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

describe('removing a phone', () => {
  it('a family phone can remove another; entries signed earlier still have a known signer', () => {
    const log = appendEntry(sampleLog(), add(iphone, "Mom's iPhone", 'mom', 'remove'), pixel);
    const r = verifyDeviceLog(log);
    expect(r.ok).toBe(true);
    expect([...r.active.keys()]).toEqual([pixel.deviceId]);
    expect(r.known.has(iphone.deviceId)).toBe(true);
  });
  it('rejects removing a phone that is not in the family, or with other keys', () => {
    expect(verifyDeviceLog(appendEntry(sampleLog(), add(evil, 'Unknown', 'mom', 'remove'), pixel)).ok).toBe(false);
    const swapped = {...add(iphone, "Mom's iPhone", 'mom', 'remove'), boxPublicKey: b64(evil.boxPublicKey)};
    expect(verifyDeviceLog(appendEntry(sampleLog(), swapped, pixel)).ok).toBe(false);
  });
  it('a removed phone cannot sign anything more, nor come back under its old keys', () => {
    let log = appendEntry(sampleLog(), add(iphone, "Mom's iPhone", 'mom', 'remove'), pixel);
    expect(verifyDeviceLog(appendEntry(log, add(evil, 'Laptop', 'mom'), iphone)).ok).toBe(false);
    log = appendEntry(log, add(iphone, "Mom's iPhone", 'mom'), pixel);
    expect(verifyDeviceLog(log).ok).toBe(false);
  });
});
