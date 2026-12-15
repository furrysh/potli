/**
 * Wrong master passwords (decided 7 Dec): 3 tries, then Potli erases its data
 * from this device. Only wrong passwords count; a failed fingerprint or face
 * does not. After an erase the phone comes back through a QR re-invite from
 * another family member, and the data returns from the family copy in Drive.
 *
 * Until the family has a safe copy in Google Drive (decided 15 Dec), an erase
 * would lose everything, so wrong passwords make the phone wait instead.
 */
export const MAX_PASSWORD_TRIES = 3;

export type AttemptState = 'ok' | 'warn' | 'last' | 'erased';

/** State after `wrong` wrong passwords in a row. */
export function attemptState(wrong: number): AttemptState {
  if (wrong <= 0) return 'ok';
  if (wrong >= MAX_PASSWORD_TRIES) return 'erased';
  if (wrong === MAX_PASSWORD_TRIES - 1) return 'last';
  return 'warn';
}

/**
 * With no safe copy yet: how long to wait after `wrong` wrong passwords in a row
 * (1 minute, then 10 minutes, then an hour each time). Every guess already costs the
 * phone real work, so this leaves a thief no useful number of tries.
 */
export function waitAfter(wrong: number): number {
  if (wrong < MAX_PASSWORD_TRIES) return 0;
  if (wrong === MAX_PASSWORD_TRIES) return 60_000;
  if (wrong === MAX_PASSWORD_TRIES + 1) return 10 * 60_000;
  return 60 * 60_000;
}
