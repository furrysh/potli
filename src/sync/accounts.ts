import {fromB64, utf8} from '../crypto/sodium';
import {verify} from '../crypto/keys';

/**
 * Which Gmail address each phone uses for the family file, so that when a
 * person leaves the family Potli can take their Google account off the backup
 * by itself (Kshitij, 15 Dec: the app decides, the family does not have to).
 *
 * Each phone writes its own note, signed with its own key, beside the "last in
 * touch" times in the family file. Another phone cannot claim an address for
 * it, and an address that a phone still in the family uses is never removed.
 */
export interface AccountNote {
  deviceId: string;
  email: string;
  at: number;
  sig: string;
}

const bytes = (deviceId: string, email: string, at: number) => utf8(`potli-account/1:${deviceId}:${email}:${at}`);

export function accountNote(deviceId: string, email: string, at: number, sign: (b: Uint8Array) => string): AccountNote {
  const e = email.trim().toLowerCase();
  return {deviceId, email: e, at, sig: sign(bytes(deviceId, e, at))};
}

/** The notes in the "seen" part of the family file. */
export function readAccounts(text: string | null): AccountNote[] {
  try {
    const o = JSON.parse(text ?? '{}') as {accounts?: unknown};
    if (!Array.isArray(o.accounts)) return [];
    return o.accounts.filter(
      (n): n is AccountNote =>
        !!n && typeof n === 'object' && typeof (n as AccountNote).deviceId === 'string' && typeof (n as AccountNote).email === 'string' && typeof (n as AccountNote).at === 'number' && typeof (n as AccountNote).sig === 'string',
    );
  } catch {
    return [];
  }
}

/** Each phone's address, from its newest note that its own key signed. Phones not given are left out. */
export function verifiedAccounts(notes: AccountNote[], devices: Map<string, {signPublicKey: string}>): Record<string, string> {
  const out: Record<string, {email: string; at: number}> = {};
  for (const n of notes) {
    const d = devices.get(n.deviceId);
    if (!d || (out[n.deviceId] && out[n.deviceId].at >= n.at)) continue;
    let good = false;
    try {
      good = verify(fromB64(n.sig), bytes(n.deviceId, n.email, n.at), fromB64(d.signPublicKey));
    } catch {
      good = false;
    }
    if (good) out[n.deviceId] = {email: n.email, at: n.at};
  }
  return Object.fromEntries(Object.entries(out).map(([id, v]) => [id, v.email]));
}

/**
 * The addresses to take off the backup when these phones leave: theirs, except
 * any that a phone staying in the family also uses. `unknown` is true when a
 * leaving or staying phone never wrote its address (an older Potli): then Potli
 * cannot tell whether an address is still in use, and leaves the choice to the family.
 */
export function accountsToRemove(leaving: string[], known: Record<string, string>, staying: Iterable<string>): {emails: string[]; unknown: boolean} {
  const keep = new Set<string>();
  let unknown = false;
  for (const id of staying) {
    if (known[id]) keep.add(known[id]);
    else unknown = true;
  }
  const emails = new Set<string>();
  for (const id of leaving) {
    const e = known[id];
    if (!e) unknown = true;
    else if (!keep.has(e)) emails.add(e);
  }
  return {emails: unknown ? [] : [...emails], unknown};
}
