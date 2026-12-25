import {open, seal, type Sealed} from '../crypto/aead';
import {deviceIdentity, familyKeyId, familyKeys, heirKeyFrom, newSecret, openFamilyKey, openKeyRing, openKeysFor, sameKey, sealFamilyKeyFor, sealKeyRing, sealKeysFor, sign, type DeviceIdentity, type FamilyKeys} from '../crypto/keys';
import {createPasskey, unlockWithPasskey, type PasskeyRecord, type PasskeyResult} from '../crypto/passkey';
import {DEFAULT_ITERATIONS, DEFAULT_MEMORY_KIB, passwordKey, type PasswordParams} from '../crypto/password';
import {b64, fromB64, fromUtf8, random, utf8, wipe} from '../crypto/sodium';
import {MAX_PASSWORD_TRIES, waitAfter} from '../logic/attempts';
import {appendEntry, verifyDeviceLog, type ActiveDevice} from '../logic/deviceLog';
import {changeAllowed} from '../logic/permissions';
import {isSame} from '../logic/duplicates';
import {cleanProfile, type DeviceEntry, type FamilyProfile, type Item, type Member} from '../logic/types';
import {isNewer, openRecord, sealRecord, type Envelope} from './records';
import type {KV} from './storage';

/** What this device keeps about itself. Every secret in it is locked. */
interface DeviceFile {
  v: 1;
  memberId: string;
  /** Shown on the lock screen ("Hello, Mom"). */
  memberName: string;
  deviceName: string;
  password: PasswordParams;
  /** This device's secret, locked by the master password key. */
  byPassword: Sealed;
  /** The same secret, locked by the fingerprint (passkey PRF) key. */
  byPasskey?: Sealed;
  passkey?: PasskeyRecord;
  /** The family key, sealed so only this device's box key opens it. */
  familyKey: string;
  /** The family's older keys (it gets a new one each time a phone is removed), sealed the same way. */
  olderKeys?: string;
}

const K = {device: 'device', log: 'deviceLog', wrong: 'wrongPasswords', safeCopy: 'safeCopy', waitUntil: 'waitUntil', rec: 'rec:', copy: 'lastSeenCopy', setting: 'set:', doc: 'doc:', docGone: 'docgone:', draft: 'draft'};
const WRAP = {password: 'potli/device-secret/v1|password', passkey: 'potli/device-secret/v1|passkey'};
const MEMBERS_ID = 'family-members';
const PROFILE_ID = 'family-profile';
const SHELVES_ID = 'family-doc-files';
/** The Family Recovery Sheet's public lock (never the code itself). */
const RECOVERY_ID = 'family-recovery';
const FAMILY_IDS = [PROFILE_ID, SHELVES_ID, RECOVERY_ID];
const DRIVE_ID = /^[A-Za-z0-9_-]{10,100}$/;

export type VaultState = 'new' | 'locked';

export type UnlockResult =
  | {ok: true; session: Session}
  | {ok: false; wrong: number; erased: boolean; waitUntil?: number}
  | {ok: false; passkey: Exclude<PasskeyResult, {ok: true}>['reason']};

export interface VaultOptions {
  /** Argon2id memory; 64 MiB in the app, smaller only in tests. */
  memoryKiB?: number;
  iterations?: number;
}

export class Vault {
  private kv: KV;
  private opts: Required<VaultOptions>;
  private constructor(kv: KV, opts: Required<VaultOptions>) {
    this.kv = kv;
    this.opts = opts;
  }

  static async open(kv: KV, opts: VaultOptions = {}): Promise<Vault> {
    return new Vault(kv, {memoryKiB: opts.memoryKiB ?? DEFAULT_MEMORY_KIB, iterations: opts.iterations ?? DEFAULT_ITERATIONS});
  }

  async state(): Promise<VaultState> {
    return (await this.kv.get<DeviceFile>(K.device)) ? 'locked' : 'new';
  }

  async hasPasskey(): Promise<boolean> {
    return !!(await this.kv.get<DeviceFile>(K.device))?.passkey;
  }

  /** Plain, non-secret settings kept on this phone (for example Drive file ids). */
  async setting<T>(key: string): Promise<T | undefined> {
    return this.kv.get<T>(K.setting + key);
  }

  async saveSetting(key: string, value: unknown): Promise<void> {
    await this.kv.set(K.setting + key, value);
  }

  async wrongPasswords(): Promise<number> {
    return (await this.kv.get<number>(K.wrong)) ?? 0;
  }

  /**
   * Whether the family has a copy in Google Drive this phone reached (set after a good
   * update, cleared when the copy is gone). Readable while locked, and not secret:
   * it decides whether wrong passwords erase this phone or make it wait.
   */
  async hasSafeCopy(): Promise<boolean> {
    return (await this.kv.get<boolean>(K.safeCopy)) === true;
  }

  async markSafeCopy(has: boolean): Promise<void> {
    if ((await this.hasSafeCopy()) !== has) await this.kv.set(K.safeCopy, has);
  }

  /** With no safe copy: the time before which no password is checked (0 when none). */
  async waitUntil(): Promise<number> {
    return (await this.kv.get<number>(K.waitUntil)) ?? 0;
  }

  async memberName(): Promise<string | null> {
    return (await this.kv.get<DeviceFile>(K.device))?.memberName ?? null;
  }

  /** First phone of a new family: makes the family key and this device's keys. */
  async createFamily(args: {name: string; relation: string; deviceName: string; password: string; family?: FamilyProfile}): Promise<Session> {
    const deviceSecret = newSecret();
    const familyKey = newSecret();
    const id = deviceIdentity(deviceSecret);
    const memberId = b64(random(9));
    const salt = random(16);
    const pwKey = await passwordKey(args.password, salt, this.opts.memoryKiB, this.opts.iterations);
    const file: DeviceFile = {
      v: 1,
      memberId,
      memberName: args.name.trim(),
      deviceName: args.deviceName,
      password: {salt: b64(salt), memoryKiB: this.opts.memoryKiB, iterations: this.opts.iterations},
      byPassword: seal(pwKey, deviceSecret, WRAP.password),
      familyKey: sealFamilyKeyFor(familyKey, id.boxPublicKey),
    };
    wipe(pwKey);
    const log = appendEntry(
      [],
      {deviceId: id.deviceId, deviceName: args.deviceName, memberId, action: 'add', signPublicKey: b64(id.signPublicKey), boxPublicKey: b64(id.boxPublicKey), checkedInPerson: true, when: new Date().toISOString()},
      id,
    );
    await this.kv.set(K.device, file);
    await this.kv.set(K.log, log);
    await this.kv.set(K.wrong, 0);
    const session = await this.startSession(deviceSecret, file);
    wipe(familyKey);
    await session.saveMembers([{id: memberId, name: args.name.trim(), relation: args.relation.trim()}]);
    if (args.family && cleanProfile(args.family)) await session.saveProfile(args.family);
    return session;
  }

  /** A new phone of an existing family makes its keys and a join request. */
  prepareJoin(args: {memberName: string; deviceName: string}): PendingJoin {
    const deviceSecret = newSecret();
    const id = deviceIdentity(deviceSecret);
    return {
      deviceSecret,
      request: {deviceId: id.deviceId, deviceName: args.deviceName, memberName: args.memberName, signPublicKey: b64(id.signPublicKey), boxPublicKey: b64(id.boxPublicKey)},
    };
  }

  /**
   * Finishes joining once a family phone has approved this one: checks the
   * phone list, opens the family key sealed for this phone, and saves it all
   * locked under the new member's password.
   */
  async completeJoin(pending: PendingJoin, args: {log: DeviceEntry[]; sealedFamilyKey: string; password: string; approver: string}): Promise<Session> {
    const id = deviceIdentity(pending.deviceSecret);
    const check = verifyDeviceLog(args.log);
    const me = check.active.get(id.deviceId);
    if (!check.ok || !me) throw new Error('This phone is not on the family list yet.');
    // Must have been added by the phone that showed the invite (not by a family planted in Drive).
    const myEntry = args.log.find(e => e.deviceId === id.deviceId && e.action === 'add');
    if (!args.approver || myEntry?.approvedBy !== args.approver) throw new Error('This phone was not added by the family phone that showed the code.');
    const fk = openFamilyKey(fromB64(args.sealedFamilyKey), id);
    const salt = random(16);
    const pwKey = await passwordKey(args.password, salt, this.opts.memoryKiB, this.opts.iterations);
    const file: DeviceFile = {
      v: 1,
      memberId: me.memberId,
      memberName: pending.request.memberName,
      deviceName: pending.request.deviceName,
      password: {salt: b64(salt), memoryKiB: this.opts.memoryKiB, iterations: this.opts.iterations},
      byPassword: seal(pwKey, pending.deviceSecret, WRAP.password),
      familyKey: sealFamilyKeyFor(fk, id.boxPublicKey),
    };
    wipe(pwKey, fk);
    await this.kv.set(K.device, file);
    await this.kv.set(K.log, args.log);
    await this.kv.set(K.wrong, 0);
    return this.startSession(pending.deviceSecret, file);
  }

  /**
   * Master password fallback. The wrong-try count is saved before the slow
   * check, so closing the app mid-check does not reset it. On the third wrong
   * password everything on this device is erased (decided 7 Dec), but only once
   * the family has a safe copy in Google Drive; until then the phone waits
   * longer after each wrong password instead (decided 15 Dec).
   */
  async unlockWithPassword(password: string, now = Date.now()): Promise<UnlockResult> {
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file) return {ok: false, wrong: MAX_PASSWORD_TRIES, erased: true};
    const before = await this.wrongPasswords();
    const isSafe = await this.hasSafeCopy();
    const until = await this.waitUntil();
    if (!isSafe && until > now) return {ok: false, wrong: before, erased: false, waitUntil: until};
    await this.kv.set(K.wrong, before + 1);
    const key = await passwordKey(password, fromB64(file.password.salt), file.password.memoryKiB, file.password.iterations);
    let deviceSecret: Uint8Array | null = null;
    try {
      deviceSecret = open(key, file.byPassword, WRAP.password);
    } catch {
      deviceSecret = null;
    } finally {
      wipe(key);
    }
    if (!deviceSecret) {
      const wrong = before + 1;
      if (wrong >= MAX_PASSWORD_TRIES && isSafe) {
        await this.erase();
        return {ok: false, wrong, erased: true};
      }
      const wait = waitAfter(wrong);
      if (wait) {
        await this.kv.set(K.waitUntil, now + wait);
        return {ok: false, wrong, erased: false, waitUntil: now + wait};
      }
      return {ok: false, wrong, erased: false};
    }
    await this.kv.set(K.wrong, 0);
    await this.kv.set(K.waitUntil, 0);
    return {ok: true, session: await this.startSession(deviceSecret, file)};
  }

  /** Fingerprint or face: failures here never count towards the erase rule. */
  async unlockWithPasskey(): Promise<UnlockResult> {
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file?.passkey || !file.byPasskey) return {ok: false, passkey: 'unsupported'};
    const r = await unlockWithPasskey(file.passkey);
    if (!r.ok) return {ok: false, passkey: r.reason};
    let deviceSecret: Uint8Array;
    try {
      deviceSecret = open(r.secret, file.byPasskey, WRAP.passkey);
    } catch {
      return {ok: false, passkey: 'failed'};
    } finally {
      wipe(r.secret);
    }
    await this.kv.set(K.wrong, 0);
    await this.kv.set(K.waitUntil, 0);
    return {ok: true, session: await this.startSession(deviceSecret, file)};
  }

  /** Erases everything Potli keeps on this device. The family copy is not touched. */
  async erase(): Promise<void> {
    await this.kv.destroy();
  }

  private async startSession(deviceSecret: Uint8Array, file: DeviceFile): Promise<Session> {
    const id = deviceIdentity(deviceSecret);
    const fk = openFamilyKey(fromB64(file.familyKey), id);
    const older = file.olderKeys ? openKeysFor(file.olderKeys, id) : [];
    const log = (await this.kv.get<DeviceEntry[]>(K.log)) ?? [];
    return new Session(this.kv, deviceSecret, id, fk, file.memberId, file.deviceName, log, older);
  }

  /** Turns fingerprint unlock off on this phone: only the password opens Potli then. */
  async removePasskey(): Promise<void> {
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file?.passkey) return;
    const {passkey: _p, byPasskey: _b, ...rest} = file;
    await this.kv.set(K.device, rest);
  }

  /** @internal used by Session to add the fingerprint lock. */
  async _savePasskey(deviceSecret: Uint8Array, prfKey: Uint8Array, record: PasskeyRecord): Promise<void> {
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file) throw new Error('No device file');
    await this.kv.set(K.device, {...file, passkey: record, byPasskey: seal(prfKey, deviceSecret, WRAP.passkey)});
  }
}

/** What a new phone shows to the family (in the invite exchange). Only public keys. */
export interface JoinRequest {
  deviceId: string;
  deviceName: string;
  memberName: string;
  signPublicKey: string;
  boxPublicKey: string;
}

/** A new phone waiting to be approved. Its secret stays in memory until it is saved. */
export interface PendingJoin {
  request: JoinRequest;
  deviceSecret: Uint8Array;
}

/** True if `longer` starts with every entry of `shorter`. */
function extendsLog(longer: DeviceEntry[], shorter: DeviceEntry[]): boolean {
  return longer.length >= shorter.length && shorter.every((e, i) => longer[i].hash === e.hash);
}

/** The Family Recovery Sheet in use: its public lock, when it was made and by whom. */
export interface RecoveryInfo {
  publicKey: string;
  madeAt: string;
  madeBy: string;
  /** The phone that made it, from the entry's signature (not from what the entry says). */
  madeOnDevice?: string;
  /** The Drive file anyone with the sheet's link can download: the heir's copy and papers, locked. */
  file?: string;
}

function cleanRecovery(body: unknown): RecoveryInfo | null {
  const o = (body ?? {}) as Record<string, unknown>;
  if (typeof o.publicKey !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(o.publicKey)) return null;
  return {
    publicKey: o.publicKey,
    madeAt: typeof o.madeAt === 'string' ? o.madeAt : '',
    madeBy: typeof o.madeBy === 'string' ? o.madeBy : '',
    ...(typeof o.file === 'string' && DRIVE_ID.test(o.file) ? {file: o.file} : {}),
  };
}

function cleanShelves(body: unknown): string[] {
  const list = (body as {shelves?: unknown})?.shelves;
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && DRIVE_ID.test(x)).slice(0, 8) : [];
}

export interface LoadResult {
  members: Member[];
  profile: FamilyProfile | null;
  /** Drive ids of the family's document files, once documents are turned on. */
  docShelves: string[];
  /** The Family Recovery Sheet in use, if one was made. */
  recovery: RecoveryInfo | null;
  items: Item[];
  /** Entries refused because their signature, author or permission did not check out. */
  refused: number;
  /** Who last saved each entry and when, by entry id (entry history: whoever signed it, whatever the entry says). */
  changes: Record<string, EntryChange>;
}

/** The last change to an entry, read from its signed envelope. */
export interface EntryChange {
  /** Member id of the phone that signed it. */
  by: string;
  /** ISO time of the change. */
  at: string;
  /** True when this is the entry as first saved. */
  isFirst: boolean;
}

/**
 * An unlocked Potli. Holds keys only in memory; `close()` overwrites them
 * (review F13). Every write is signed by this device.
 */
export class Session {
  private closed = false;
  devices: Map<string, ActiveDevice>;
  /** Every phone ever in the family: entries made by a since-removed phone still open. */
  private signers: Map<string, ActiveDevice>;
  logProblem: number | null;

  private kv: KV;
  private deviceSecret: Uint8Array;
  private keys: FamilyKeys;
  private familyKey: Uint8Array;
  /** The family's earlier keys, newest first: entries made before a phone was removed open with these. */
  private olderKeys: Uint8Array[];
  private olderRecordKeys: Uint8Array[];
  readonly identity: DeviceIdentity;
  readonly memberId: string;
  readonly deviceName: string;
  deviceLog: DeviceEntry[];

  constructor(kv: KV, deviceSecret: Uint8Array, identity: DeviceIdentity, familyKey: Uint8Array, memberId: string, deviceName: string, deviceLog: DeviceEntry[], olderKeys: Uint8Array[] = []) {
    this.kv = kv;
    this.deviceSecret = deviceSecret;
    this.identity = identity;
    this.familyKey = familyKey;
    this.keys = familyKeys(familyKey);
    this.olderKeys = olderKeys;
    this.olderRecordKeys = olderKeys.map(k => familyKeys(k).recordKey);
    this.memberId = memberId;
    this.deviceName = deviceName;
    this.deviceLog = deviceLog;
    const check = verifyDeviceLog(deviceLog);
    this.devices = check.active;
    this.signers = check.known;
    this.logProblem = check.ok ? null : check.badIndex;
  }

  /** A longer phone list from the family copy that checks out, but no longer has this phone. */
  removedFrom(log: DeviceEntry[]): boolean {
    const check = verifyDeviceLog(log);
    return check.ok && extendsLog(log, this.deviceLog) && !check.active.has(this.identity.deviceId) && check.known.has(this.identity.deviceId);
  }

  /**
   * Whether a family copy can be read: it was signed by a phone still in the
   * family. A removed phone could otherwise keep writing copies that carry the
   * phone list from before it was removed. A copy from a family phone whose list
   * differs (two phones changed the list at the same moment, or one is behind) is
   * still read: each entry is checked against this phone's own list, and keys for
   * phones off this list are never written back.
   */
  trustsCopy(signer: string): boolean {
    return this.devices.has(signer);
  }

  /** When a phone was taken out of the family, if it was. */
  private removedAt(deviceId: string): string | null {
    for (const e of this.deviceLog) if (e.action === 'remove' && e.deviceId === deviceId) return e.when;
    return null;
  }

  /**
   * Replaces the phone list with a longer one from the family copy. Only
   * accepted if it fully checks out and continues the list this phone has.
   */
  async adoptDeviceLog(log: DeviceEntry[]): Promise<boolean> {
    this.live();
    const check = verifyDeviceLog(log);
    if (!check.ok || !extendsLog(log, this.deviceLog) || !check.active.has(this.identity.deviceId)) return false;
    this.deviceLog = log;
    this.devices = check.active;
    this.signers = check.known;
    this.logProblem = null;
    await this.kv.set(K.log, log);
    return true;
  }

  /**
   * Adds a new phone after the in-person check (review F4): signs its entry
   * in the phone list and seals the family key so only that phone can open it.
   */
  async approveDevice(req: JoinRequest, memberId: string): Promise<{log: DeviceEntry[]; sealedFamilyKey: string}> {
    this.live();
    const log = appendEntry(
      this.deviceLog,
      {deviceId: req.deviceId, deviceName: req.deviceName, memberId, action: 'add', signPublicKey: req.signPublicKey, boxPublicKey: req.boxPublicKey, checkedInPerson: true, when: new Date().toISOString()},
      this.identity,
    );
    if (!(await this.adoptDeviceLog(log))) throw new Error('Could not add that phone.');
    return {log, sealedFamilyKey: sealFamilyKeyFor(this.familyKey, fromB64(req.boxPublicKey))};
  }

  /**
   * Takes a phone out of the family (lost, sold, or Potli deleted from it).
   * Signed by this phone. The family gets a new family key at once, which only the
   * phones still on the list receive at the next update, so the removed phone can
   * open nothing added or changed from now on; every phone ignores anything new it sends.
   */
  async removeDevice(deviceId: string): Promise<DeviceEntry[]> {
    this.live();
    if (deviceId === this.identity.deviceId) throw new Error('Use Erase to take Potli off this phone.');
    const d = this.devices.get(deviceId);
    if (!d) throw new Error('That phone is not in the family.');
    const log = appendEntry(
      this.deviceLog,
      {deviceId, deviceName: d.deviceName, memberId: d.memberId, action: 'remove', signPublicKey: d.signPublicKey, boxPublicKey: d.boxPublicKey, checkedInPerson: false, when: new Date().toISOString()},
      this.identity,
    );
    if (!(await this.adoptDeviceLog(log))) throw new Error('Could not remove that phone.');
    await this.newFamilyKey();
    return log;
  }

  /** A fresh family key; the one in use joins the older keys. Takes effect for everything locked from now on. */
  private async newFamilyKey(): Promise<void> {
    await this.useKeys(newSecret(), [this.familyKey, ...this.olderKeys]);
  }

  /** Makes `current` the family key and keeps `older` (duplicates and `current` dropped), here and in this phone's file. */
  private async useKeys(current: Uint8Array, older: Uint8Array[]): Promise<void> {
    const keep: Uint8Array[] = [];
    for (const k of older) if (!sameKey(k, current) && !keep.some(x => sameKey(x, k))) keep.push(k);
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file) throw new Error('No device file');
    await this.kv.set(K.device, {...file, familyKey: sealFamilyKeyFor(current, this.identity.boxPublicKey), olderKeys: sealKeysFor(keep, this.identity.boxPublicKey)});
    const dropped = [this.familyKey, ...this.olderKeys].filter(k => !sameKey(k, current) && !keep.some(x => x === k));
    wipe(this.keys.recordKey, this.keys.blindKey, ...this.olderRecordKeys, ...dropped);
    this.familyKey = current;
    this.olderKeys = keep;
    this.keys = familyKeys(current);
    this.olderRecordKeys = keep.map(k => familyKeys(k).recordKey);
  }

  /** Has the family's key ever changed (a phone was removed)? Then the family copy carries the key ring. */
  get keyChanged(): boolean {
    return this.olderKeys.length > 0;
  }

  /** The short name of the family key in use. */
  keyId(): string {
    this.live();
    return familyKeyId(this.familyKey);
  }

  /** The older keys, locked with the one in use, for the family copy. */
  keyRing(): Sealed {
    this.live();
    return sealKeyRing(this.familyKey, this.olderKeys);
  }

  /**
   * Compares the family key in the family copy with this phone's, and takes the
   * newer one. `write`: the family copy should be written again (it lacks keys this
   * phone has, or still holds an older key); `resealAll`: every phone's sealed key in
   * it is out of date. `waiting`: the copy uses a key this phone has not received yet
   * (another family phone puts it back at its next update).
   */
  async takeFamilyKey(copy: {sealedForMe?: string; keyId?: string; ring?: Sealed}): Promise<{state: 'same' | 'adopted' | 'waiting'; write: boolean; resealAll: boolean}> {
    this.live();
    const has = (k: Uint8Array) => sameKey(k, this.familyKey) || this.olderKeys.some(o => sameKey(o, k));
    const ringWith = (k: Uint8Array): Uint8Array[] | null => {
      if (!copy.ring) return null;
      try {
        return openKeyRing(k, copy.ring);
      } catch {
        return null;
      }
    };
    let k: Uint8Array | null = null;
    if (copy.sealedForMe)
      try {
        k = openFamilyKey(fromB64(copy.sealedForMe), this.identity);
      } catch {
        k = null;
      }
    if (!k) {
      const mine = this.keyId();
      if (copy.keyId && copy.keyId !== mine) return {state: 'waiting', write: false, resealAll: false};
      return {state: 'same', write: this.keyChanged && copy.keyId !== mine, resealAll: false};
    }
    if (copy.keyId && copy.keyId !== familyKeyId(k)) {
      wipe(k);
      return {state: 'waiting', write: false, resealAll: false};
    }
    const ring = ringWith(k);
    const learned = (ring ?? []).filter(x => !has(x));
    if (sameKey(k, this.familyKey)) {
      wipe(k);
      if (learned.length) await this.useKeys(this.familyKey, [...this.olderKeys, ...learned]);
      const ringHasAll = !!ring && this.olderKeys.every(o => ring.some(r => sameKey(r, o)));
      return {state: 'same', write: this.keyChanged && (!ringHasAll || copy.keyId !== this.keyId()), resealAll: false};
    }
    if (has(k)) {
      // The copy still hands out an older key (written before this phone's change reached it).
      wipe(k);
      if (learned.length) await this.useKeys(this.familyKey, [...this.olderKeys, ...learned]);
      return {state: 'same', write: true, resealAll: true};
    }
    // A newer key from another family phone. If that phone did not know this phone's own
    // newest key (both removed a phone at the same time), the family gets one more new key,
    // so a phone either of them removed has neither.
    const forked = !(ring ?? []).some(x => sameKey(x, this.familyKey));
    await this.useKeys(k, [...(ring ?? []), this.familyKey, ...this.olderKeys]);
    if (forked) await this.newFamilyKey();
    const ringHasAll = !!ring && this.olderKeys.every(o => ring.some(r => sameKey(r, o)));
    return {state: 'adopted', write: forked || !ringHasAll, resealAll: forked};
  }

  /**
   * The family key sealed for a phone on the list. Any family phone can do this
   * for a phone the signed list already holds, so a new phone whose key went
   * missing (two phones writing the family copy at once) still gets it.
   */
  sealedFor(deviceId: string): string | null {
    this.live();
    const d = this.devices.get(deviceId);
    return d ? sealFamilyKeyFor(this.familyKey, fromB64(d.boxPublicKey)) : null;
  }

  /** The family key sealed for this phone's own box key (for the family copy). */
  sealedForMe(): string {
    this.live();
    return sealFamilyKeyFor(this.familyKey, this.identity.boxPublicKey);
  }

  private live() {
    if (this.closed) throw new Error('Potli is locked');
  }

  /** The record key in use first, then the older ones. */
  private recordKeys(): Uint8Array[] {
    return [this.keys.recordKey, ...this.olderRecordKeys];
  }

  async load(): Promise<LoadResult> {
    this.live();
    let members: Member[] = [];
    let profile: FamilyProfile | null = null;
    let docShelves: string[] = [];
    let recovery: RecoveryInfo | null = null;
    const items: Item[] = [];
    const changes: Record<string, EntryChange> = {};
    let refused = 0;
    for (const key of await this.kv.keys(K.rec)) {
      const env = await this.kv.get<Envelope>(key);
      if (!env) continue;
      const r = openRecord<unknown>(env, this.recordKeys(), this.signers);
      if (!r.ok) {
        refused++;
        continue;
      }
      if (env.kind === 'members') members = r.body as Member[];
      else if (env.kind === 'family' && env.id === PROFILE_ID) profile = cleanProfile(r.body);
      else if (env.kind === 'family' && env.id === SHELVES_ID) docShelves = cleanShelves(r.body);
      else if (env.kind === 'family' && env.id === RECOVERY_ID) {
        // Who made the sheet is whoever signed it, whatever the entry claims.
        const c = cleanRecovery(r.body);
        recovery = c && {...c, madeBy: r.authorMember, madeOnDevice: env.author};
      }
      else if (env.kind === 'family') refused++;
      else {
        const item = r.body as Item;
        // The stored copy must itself respect the owner rule (it was checked against the version before when it arrived).
        if (item.id !== env.id) refused++;
        else {
          items.push(item);
          changes[item.id] = {by: r.authorMember, at: env.at, isFirst: env.version === 1};
        }
      }
    }
    return {members, profile, docShelves, recovery, items, refused, changes};
  }

  private async current(id: string): Promise<{env: Envelope; body: unknown; authorMember: string} | null> {
    const env = await this.kv.get<Envelope>(K.rec + id);
    if (!env) return null;
    const r = openRecord<unknown>(env, this.recordKeys(), this.signers);
    return r.ok ? {env, body: r.body, authorMember: r.authorMember} : null;
  }

  /** Opens with the family's keys and carries a family phone's signature (the monthly backup check, sync/backupCheck.ts). */
  canOpen(env: Envelope): boolean {
    return openRecord<unknown>(env, this.recordKeys(), this.signers).ok;
  }

  /** Another entry of the same owner, not in the bin, that is the same thing (logic/duplicates isSame). */
  private async hasTwin(item: Item): Promise<boolean> {
    for (const key of await this.kv.keys(K.rec)) {
      const env = await this.kv.get<Envelope>(key);
      if (!env || env.kind !== 'item' || env.id === item.id) continue;
      const r = openRecord<Item>(env, this.recordKeys(), this.signers);
      if (r.ok && !r.body.inBin && r.body.ownerId === item.ownerId && isSame(r.body, item)) return true;
    }
    return false;
  }

  /** Saves a new or changed entry. Refuses if this member may not change it. */
  async saveItem(item: Item): Promise<void> {
    this.live();
    const prev = await this.current(item.id);
    const before = prev ? (prev.body as Item) : undefined;
    if (!changeAllowed(before, item, this.memberId, !!before && (await this.hasTwin(before)))) throw new Error('Only the owner or caretaker can change this entry.');
    const env = sealRecord({kind: 'item', id: item.id, version: (prev?.env.version ?? 0) + 1, body: item, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + item.id, env);
  }

  async saveMembers(members: Member[]): Promise<void> {
    this.live();
    const prev = await this.current(MEMBERS_ID);
    const env = sealRecord({kind: 'members', id: MEMBERS_ID, version: (prev?.env.version ?? 0) + 1, body: members, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + MEMBERS_ID, env);
  }

  /** The family's name and photo. Any family member may change them. */
  async saveProfile(p: FamilyProfile): Promise<void> {
    this.live();
    const body = cleanProfile(p) ?? {name: ''};
    const prev = await this.current(PROFILE_ID);
    const env = sealRecord({kind: 'family', id: PROFILE_ID, version: (prev?.env.version ?? 0) + 1, body, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + PROFILE_ID, env);
  }

  /** Shares the document files' Drive ids with every family phone. */
  async saveDocShelves(ids: string[]): Promise<void> {
    this.live();
    const prev = await this.current(SHELVES_ID);
    const env = sealRecord({kind: 'family', id: SHELVES_ID, version: (prev?.env.version ?? 0) + 1, body: {shelves: cleanShelves({shelves: ids})}, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + SHELVES_ID, env);
  }

  /**
   * A new Family Recovery Sheet: every family phone learns its public lock and seals
   * the heir's copy to it from then on. The old sheet's code stops opening new copies.
   */
  async saveRecovery(publicKey: string, file?: string, now = new Date()): Promise<void> {
    this.live();
    const body = cleanRecovery({publicKey, madeAt: now.toISOString(), madeBy: this.memberId, file});
    if (!body) throw new Error('Not a recovery lock');
    const prev = await this.current(RECOVERY_ID);
    const env = sealRecord({kind: 'family', id: RECOVERY_ID, version: (prev?.env.version ?? 0) + 1, body, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + RECOVERY_ID, env);
  }

  /** The heir's copy key for one sheet (sync/heir.ts). A fresh copy each time; wipe it after use. */
  heirKey(sheetLock: string): Uint8Array {
    this.live();
    return heirKeyFrom(this.familyKey, sheetLock);
  }

  /** A document's locked pages kept on this phone; `pending` until they are in Google Drive. */
  /**
   * What was on screen when Potli locked (the page, and what was typed so far),
   * locked with the family key on this phone only, so unlocking can carry on.
   */
  async saveDraft(draft: unknown, now = Date.now()): Promise<void> {
    this.live();
    if (draft === null) return this.kv.del(K.draft);
    await this.kv.set(K.draft, seal(this.keys.recordKey, utf8(JSON.stringify({at: now, draft})), `potli/draft/v1:${this.identity.deviceId}`));
  }

  /** The draft, if it is younger than `maxAgeMs`; it is used up either way. */
  async takeDraft<T>(maxAgeMs: number, now = Date.now()): Promise<T | null> {
    this.live();
    const sealed = await this.kv.get<Sealed>(K.draft);
    await this.kv.del(K.draft);
    if (!sealed) return null;
    for (const key of this.recordKeys()) {
      try {
        const {at, draft} = JSON.parse(fromUtf8(open(key, sealed, `potli/draft/v1:${this.identity.deviceId}`))) as {at: number; draft: T};
        return now - at <= maxAgeMs ? draft : null;
      } catch {
        // Locked before the family key changed: try the older key.
      }
    }
    return null;
  }

  async keepDoc(id: string, sealed: Sealed, pending: boolean): Promise<void> {
    this.live();
    await this.kv.set(K.doc + id, {sealed, pending});
  }

  async keptDoc(id: string): Promise<Sealed | undefined> {
    this.live();
    return (await this.kv.get<{sealed: Sealed}>(K.doc + id))?.sealed;
  }

  async pendingDocs(): Promise<Array<{id: string; sealed: Sealed}>> {
    this.live();
    const out: Array<{id: string; sealed: Sealed}> = [];
    for (const key of await this.kv.keys(K.doc)) {
      const v = await this.kv.get<{sealed: Sealed; pending: boolean}>(key);
      if (v?.pending) out.push({id: key.slice(K.doc.length), sealed: v.sealed});
    }
    return out;
  }

  /** Ids of every document whose locked pages this phone keeps. */
  async keptDocIds(): Promise<string[]> {
    this.live();
    return (await this.kv.keys(K.doc)).map(k => k.slice(K.doc.length));
  }

  /** A removed document: dropped here now, and from Google Drive at the next update. */
  async dropDoc(id: string): Promise<void> {
    this.live();
    await this.kv.del(K.doc + id);
    await this.kv.set(K.docGone + id, true);
  }

  async droppedDocs(): Promise<string[]> {
    this.live();
    return (await this.kv.keys(K.docGone)).map(k => k.slice(K.docGone.length));
  }

  async docSent(id: string, gone = false): Promise<void> {
    this.live();
    if (gone) await this.kv.del(K.docGone + id);
    else {
      const v = await this.kv.get<{sealed: Sealed}>(K.doc + id);
      if (v) await this.kv.set(K.doc + id, {sealed: v.sealed, pending: false});
    }
  }

  /** Every locked entry on this phone, as stored (for sync). */
  async envelopes(): Promise<Envelope[]> {
    this.live();
    const out: Envelope[] = [];
    for (const key of await this.kv.keys(K.rec)) {
      const env = await this.kv.get<Envelope>(key);
      if (env) out.push(env);
    }
    return out;
  }

  /**
   * Takes an entry that arrived from the family copy. Accepted only if it is
   * signed by a family phone, opens with the family key, is newer than what
   * this phone has, and its author was allowed to make the change (judged
   * against the version this phone already has). Returns why not otherwise.
   */
  async acceptEnvelope(env: Envelope): Promise<'accepted' | 'same-or-older' | 'refused'> {
    this.live();
    const mine = await this.kv.get<Envelope>(K.rec + env.id);
    if (mine && !isNewer(env, mine)) return 'same-or-older';
    const r = openRecord<unknown>(env, this.recordKeys(), this.signers);
    if (!r.ok || env.kind !== (mine?.kind ?? env.kind)) return 'refused';
    // Nothing a phone wrote after it was taken out of the family counts.
    const gone = this.removedAt(env.author);
    if (gone && !(Date.parse(env.at) < Date.parse(gone))) return 'refused';
    // The family's member list and its name and photo each live under one fixed id.
    if ((env.kind === 'members' && env.id !== MEMBERS_ID) || (env.kind === 'family' && !FAMILY_IDS.includes(env.id))) return 'refused';
    if (env.kind === 'item') {
      const item = r.body as Item;
      if (item.id !== env.id) return 'refused';
      const before = mine ? openRecord<Item>(mine, this.recordKeys(), this.signers) : null;
      const was = before?.ok ? before.body : undefined;
      if (!changeAllowed(was, item, r.authorMember, !!was && (await this.hasTwin(was)))) return 'refused';
    }
    await this.kv.set(K.rec + env.id, env);
    return 'accepted';
  }

  /** Signs bytes as this phone (for the family index). */
  signAsDevice(bytes: Uint8Array): string {
    this.live();
    return sign(bytes, this.identity);
  }

  async lastSeenCopy(): Promise<number> {
    return (await this.kv.get<number>(K.copy)) ?? 0;
  }

  async setLastSeenCopy(n: number): Promise<void> {
    if (n > (await this.lastSeenCopy())) await this.kv.set(K.copy, n);
  }

  /** Adds fingerprint or face unlock on this device. */
  async addPasskey(vault: Vault, memberName: string): Promise<PasskeyResult> {
    this.live();
    const r = await createPasskey(memberName);
    if (r.ok) {
      await vault._savePasskey(this.deviceSecret, r.secret, r.record);
      wipe(r.secret);
    }
    return r;
  }

  /** Overwrites every key in memory. */
  close(): void {
    if (this.closed) return;
    this.closed = true;
    wipe(this.deviceSecret, this.familyKey, this.keys.recordKey, this.keys.blindKey, this.identity.signSecretKey, this.identity.boxSecretKey, ...this.olderKeys, ...this.olderRecordKeys);
  }
}
