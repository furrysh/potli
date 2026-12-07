/**
 * Wrong master passwords (decided 7 Dec): 3 tries, then Potli erases its data
 * from this device. Only wrong passwords count; a failed fingerprint or face
 * does not. After an erase the phone comes back through a QR re-invite from
 * another family member, and the data returns from the family copy in Drive.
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
