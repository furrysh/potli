import {b64, canonical, fromB64, fromUtf8, hash, random, sodium, utf8} from '../crypto/sodium';
import {sixWords} from '../logic/sixWords';
import type {JoinRequest} from '../vault/vault';
import type {Remote} from './remote';

/**
 * Adding a phone (review F4). The family phone shows a QR code holding a
 * one-time secret. The new phone puts its public keys in the family's inbox
 * file, sealed with a check only the secret can make, and both screens show
 * the same six words. Someone with Drive access but without the QR code
 * cannot make a request the family phone will accept.
 */
export interface Invite {
  secret: Uint8Array;
  expires: number; // ms since 1970
  /** Drive ids of the family's files, in FILE_NAMES order, so the new phone can pick them. */
  files: string[];
  /**
   * The inviting phone's device id (a fingerprint of its signing key). The new
   * phone only accepts a family whose list shows it was added by this phone,
   * so a fake family planted in Drive cannot capture it.
   */
  approver: string;
  /** The family's name, shown on the new phone before joining. A hint only. */
  family?: string;
  /** Who the new phone is for, chosen on the family phone; the new phone shows it instead of asking. */
  member?: string;
  /**
   * The Gmail address the new phone signs in to Google with, chosen on the family phone
   * when the code is made (Kshitij, 21 Dec: addresses are only added here). The family
   * copy is shared with it then, and the new phone tells Google to open that account.
   */
  email?: string;
}

/**
 * How long a code works. An hour: an older member can take a long time over
 * Google sign-in and the file pick on the new phone (Kshitij, 10 Dec).
 */
export const INVITE_MINUTES = 60;

/** Six matching words on both phones before approving. Off: the family phone allows with one tap (the QR secret proves the phones met). */
export const SHOW_WORDS = false;

const EMAIL = /^[^\s@,:]{1,64}@[^\s@,:]{1,190}$/;

export function newInvite(now = Date.now(), files: string[] = [], approver = '', family = '', member = '', email = ''): Invite {
  const inv: Invite = {secret: random(16), expires: now + INVITE_MINUTES * 60_000, files, approver};
  const name = family.trim().slice(0, 40);
  if (name) inv.family = name;
  const who = member.trim().slice(0, 40);
  if (who) inv.member = who;
  const mail = email.trim().toLowerCase();
  if (EMAIL.test(mail)) inv.email = mail;
  return inv;
}

/** What the QR code carries (never any key: the secret only proves the phones met). */
export function inviteCode(inv: Invite): string {
  const base = `potli:1:${b64(inv.secret)}:${inv.expires}:${inv.approver}:${inv.files.join('.')}`;
  const family = inv.family ? b64(utf8(inv.family)) : '';
  const member = inv.member ? b64(utf8(inv.member)) : '';
  if (inv.email) return `${base}:${family}:${member}:${b64(utf8(inv.email))}`;
  if (inv.member) return `${base}:${family}:${member}`;
  return inv.family ? `${base}:${family}` : base;
}

function cleanName(b: string): string {
  // eslint-disable-next-line no-control-regex
  return fromUtf8(fromB64(b)).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40);
}

export function readInviteCode(code: string): Invite | null {
  // Also accepts the whole invite link, as it is when pasted from a message.
  let text = code.trim();
  const at = text.indexOf('#join=');
  if (at >= 0) {
    try {
      text = decodeURIComponent(text.slice(at + 6));
    } catch {
      return null;
    }
  }
  const m = /^potli:1:([A-Za-z0-9_-]{22}):(\d{10,16}):([A-Za-z0-9_-]{0,30}):([A-Za-z0-9_.-]{0,400})(?::([A-Za-z0-9_-]{0,240}))?(?::([A-Za-z0-9_-]{0,240}))?(?::([A-Za-z0-9_-]{1,340}))?$/.exec(text);
  if (!m) return null;
  try {
    const inv: Invite = {secret: fromB64(m[1]), expires: Number(m[2]), approver: m[3], files: m[4] ? m[4].split('.') : []};
    const family = m[5] ? cleanName(m[5]) : '';
    if (family) inv.family = family;
    const member = m[6] ? cleanName(m[6]) : '';
    if (member) inv.member = member;
    const email = m[7] ? fromUtf8(fromB64(m[7])).trim().toLowerCase() : '';
    if (EMAIL.test(email)) inv.email = email;
    return inv;
  } catch {
    return null;
  }
}

function mac(secret: Uint8Array, req: JoinRequest): string {
  return b64(hash(canonical(['potli/join/v1', req.deviceId, req.deviceName, req.memberName, req.signPublicKey, req.boxPublicKey]), 32, hash(secret, 32)));
}

export function wordsFor(inv: Invite, req: JoinRequest): string[] {
  return sixWords(inv.secret, req.signPublicKey, req.boxPublicKey);
}

interface Inbox {
  format: 'potli-inbox/1';
  requests: Array<{request: JoinRequest; mac: string; at: number}>;
}

async function readInbox(remote: Remote): Promise<Inbox> {
  try {
    const t = await remote.read('inbox');
    const parsed = t ? (JSON.parse(t) as Inbox) : null;
    return parsed?.format === 'potli-inbox/1' ? parsed : {format: 'potli-inbox/1', requests: []};
  } catch {
    return {format: 'potli-inbox/1', requests: []};
  }
}

/** New phone: leave a request in the inbox. Old requests (over a day) are dropped. */
export async function sendJoinRequest(remote: Remote, inv: Invite, request: JoinRequest, now = Date.now()): Promise<void> {
  const inbox = await readInbox(remote);
  const requests = inbox.requests.filter(r => now - r.at < 86_400_000 && r.request.deviceId !== request.deviceId);
  requests.push({request, mac: mac(inv.secret, request), at: now});
  await remote.write('inbox', JSON.stringify({format: 'potli-inbox/1', requests} satisfies Inbox));
}

/** Family phone: find the request made with this invite's secret, if it has arrived. */
export async function findJoinRequest(remote: Remote, inv: Invite, now = Date.now()): Promise<JoinRequest | null> {
  return (await findJoinRequests(remote, inv, now))[0] ?? null;
}

/**
 * Every request made with this invite's secret, one per phone. More than one
 * means someone else also has the code (a photo of the screen, a copied code):
 * the family phone then allows neither (security audit finding 6).
 */
export async function findJoinRequests(remote: Remote, inv: Invite, now = Date.now()): Promise<JoinRequest[]> {
  if (now > inv.expires) return [];
  const inbox = await readInbox(remote);
  const out: JoinRequest[] = [];
  for (const r of inbox.requests) {
    const expected = mac(inv.secret, r.request);
    if (expected.length === r.mac.length && sodium.memcmp(fromB64(expected), fromB64(r.mac)) && !out.some(x => x.deviceId === r.request.deviceId)) out.push(r.request);
  }
  return out;
}

/**
 * New phone: is its request still in the inbox? Another phone writing the
 * family copy at the same moment can knock it out, and then the family phone
 * would wait for ever, so the new phone checks and sends it again.
 */
export async function hasJoinRequest(remote: Remote, deviceId: string): Promise<boolean> {
  return (await readInbox(remote)).requests.some(r => r.request.deviceId === deviceId);
}
