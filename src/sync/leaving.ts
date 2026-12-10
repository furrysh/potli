import {fromB64, utf8} from '../crypto/sodium';
import {verify} from '../crypto/keys';

/**
 * A phone erased from its own Settings cannot sign itself off the family's
 * phone list (a list entry must come from a phone that stays). So it leaves
 * this note, signed with its own key, beside the "last in touch" times in the
 * family file; the next family phone checks the signature and takes it off the
 * list. Kshitij, 10 Dec: an erased phone must not stay on the list.
 */
export interface LeaveNote {
  deviceId: string;
  at: number;
  sig: string;
}

/** Notes older than this are dropped unread (a phone that was added back since). */
const KEEP_MS = 90 * 24 * 60 * 60_000;

const bytes = (deviceId: string, at: number) => utf8(`potli-leave/1:${deviceId}:${at}`);

export function leaveNote(deviceId: string, at: number, sign: (b: Uint8Array) => string): LeaveNote {
  return {deviceId, at, sig: sign(bytes(deviceId, at))};
}

export function leaveNoteValid(n: LeaveNote, signPublicKey: string, now = Date.now()): boolean {
  if (now - n.at > KEEP_MS || n.at - now > 60 * 60_000) return false;
  try {
    return verify(fromB64(n.sig), bytes(n.deviceId, n.at), fromB64(signPublicKey));
  } catch {
    return false;
  }
}

/** The notes in the "seen" part of the family file (other phones' times are kept apart). */
export function readLeaving(text: string | null): LeaveNote[] {
  try {
    const o = JSON.parse(text ?? '{}') as {leaving?: unknown};
    if (!Array.isArray(o.leaving)) return [];
    return o.leaving.filter((n): n is LeaveNote => !!n && typeof n === 'object' && typeof (n as LeaveNote).deviceId === 'string' && typeof (n as LeaveNote).at === 'number' && typeof (n as LeaveNote).sig === 'string');
  } catch {
    return [];
  }
}
