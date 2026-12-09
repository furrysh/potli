/**
 * Backup numbers people can read out: the date, then which backup of that day
 * it is (20261209-3 is the third backup on 9 December 2026). The family file
 * keeps the day and the copy number its first backup had; copy numbers only
 * ever go up, so the count follows from them. Holds no secrets.
 */
export interface BackupDay {
  day: string; // YYYYMMDD, the phone's own date
  first: number; // copy number of that day's first backup
}

export function dayOf(now: Date): string {
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
}

export function readBackupDay(text: string | null): BackupDay | null {
  try {
    const b = JSON.parse(text ?? 'null') as BackupDay | null;
    return b && /^\d{8}$/.test(b.day) && Number.isInteger(b.first) && b.first > 0 ? {day: b.day, first: b.first} : null;
  } catch {
    return null;
  }
}

/**
 * After a sync: what the family file should now say (null if unchanged), and the
 * backup's number. `wrote` is whether this phone just made a new backup.
 */
export function numberBackup(stored: BackupDay | null, copy: number, wrote: boolean, now: Date): {next: BackupDay | null; label: string | null} {
  if (copy < 1) return {next: null, label: null};
  const today = dayOf(now);
  let b = stored;
  let next: BackupDay | null = null;
  if (!b || (wrote && b.day !== today) || copy < b.first) {
    b = {day: today, first: copy};
    next = b;
  }
  return {next, label: `${b.day}-${copy - b.first + 1}`};
}
