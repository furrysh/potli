import {describe, expect, it} from 'vitest';
import {appendEntry, verifyDeviceLog} from './deviceLog';
import type {DeviceEntry} from './types';

function sampleLog(): DeviceEntry[] {
  let log: DeviceEntry[] = [];
  log = appendEntry(log, {deviceId: 'pixel', deviceName: "Dad's Pixel", memberId: 'dad', action: 'add', approvedBy: null, checkedInPerson: true, when: '1 Dec'});
  log = appendEntry(log, {deviceId: 'iphone', deviceName: "Mom's iPhone", memberId: 'mom', action: 'add', approvedBy: 'pixel', checkedInPerson: true, when: '2 Dec'});
  return log;
}

describe('verifyDeviceLog', () => {
  it('accepts a chain where every device was approved by an earlier one', () => {
    expect(verifyDeviceLog(sampleLog())).toEqual({ok: true});
  });
  it('rejects an entry slipped in by someone with Drive access (unknown approver)', () => {
    const log = appendEntry(sampleLog(), {deviceId: 'evil', deviceName: 'Unknown laptop', memberId: 'mom', action: 'add', approvedBy: 'stranger', checkedInPerson: false, when: '3 Dec'});
    expect(verifyDeviceLog(log)).toEqual({ok: false, badIndex: 2});
  });
  it('rejects a second founder entry', () => {
    const log = appendEntry(sampleLog(), {deviceId: 'evil', deviceName: 'Laptop', memberId: 'mom', action: 'add', approvedBy: null, checkedInPerson: false, when: '3 Dec'});
    expect(verifyDeviceLog(log)).toEqual({ok: false, badIndex: 2});
  });
  it('rejects an edited entry (broken hash chain)', () => {
    const log = sampleLog();
    log[1] = {...log[1], deviceName: 'Changed'};
    expect(verifyDeviceLog(log).ok).toBe(false);
  });
  it('a removed device can no longer approve', () => {
    let log = appendEntry(sampleLog(), {deviceId: 'pixel', deviceName: "Dad's Pixel", memberId: 'dad', action: 'remove', approvedBy: 'iphone', checkedInPerson: false, when: '4 Dec'});
    log = appendEntry(log, {deviceId: 'tab', deviceName: 'Tablet', memberId: 'dad', action: 'add', approvedBy: 'pixel', checkedInPerson: true, when: '5 Dec'});
    expect(verifyDeviceLog(log)).toEqual({ok: false, badIndex: 3});
  });
});
