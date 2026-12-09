import {describe, expect, it} from 'vitest';
import {numberBackup, readBackupDay} from './backupNo';

const d = (s: string) => new Date(`${s}T12:00:00`);

describe('backup numbers', () => {
  it('counts backups within a day and starts again the next day', () => {
    let r = numberBackup(null, 41, true, d('2026-12-09'));
    expect(r.label).toBe('20261209-1');
    const stored = r.next;
    expect(numberBackup(stored, 43, true, d('2026-12-09'))).toEqual({next: null, label: '20261209-3'});
    r = numberBackup(stored, 44, true, d('2026-12-10'));
    expect(r.label).toBe('20261210-1');
    expect(r.next).toEqual({day: '20261210', first: 44});
  });
  it('a phone that only reads keeps the number of the last backup, from its day', () => {
    expect(numberBackup({day: '20261209', first: 41}, 45, false, d('2026-12-11'))).toEqual({next: null, label: '20261209-5'});
  });
  it('ignores nonsense in the file', () => {
    expect(readBackupDay('{"day":"x","first":1}')).toBeNull();
    expect(readBackupDay('oops')).toBeNull();
    expect(readBackupDay('{"day":"20261209","first":3}')).toEqual({day: '20261209', first: 3});
  });
});
