import {open, seal, type Sealed} from '../crypto/aead';
import {deviceIdentity, familyKeys, newSecret, openFamilyKey, sealFamilyKeyFor, type DeviceIdentity, type FamilyKeys} from '../crypto/keys';
import {createPasskey, unlockWithPasskey, type PasskeyRecord, type PasskeyResult} from '../crypto/passkey';
import {DEFAULT_ITERATIONS, DEFAULT_MEMORY_KIB, passwordKey, type PasswordParams} from '../crypto/password';
import {b64, fromB64, random, wipe} from '../crypto/sodium';
import {MAX_PASSWORD_TRIES} from '../logic/attempts';
import {appendEntry, verifyDeviceLog, type ActiveDevice} from '../logic/deviceLog';
import {changeAllowed} from '../logic/permissions';
import type {DeviceEntry, Item, Member} from '../logic/types';
import {openRecord, sealRecord, type Envelope} from './records';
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
}

const K = {device: 'device', log: 'deviceLog', wrong: 'wrongPasswords', rec: 'rec:'};
const WRAP = {password: 'potli/device-secret/v1|password', passkey: 'potli/device-secret/v1|passkey'};
const MEMBERS_ID = 'family-members';

export type VaultState = 'new' | 'locked';

export type UnlockResult =
  | {ok: true; session: Session}
  | {ok: false; wrong: number; erased: boolean}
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

  async wrongPasswords(): Promise<number> {
    return (await this.kv.get<number>(K.wrong)) ?? 0;
  }

  async memberName(): Promise<string | null> {
    return (await this.kv.get<DeviceFile>(K.device))?.memberName ?? null;
  }

  /** First phone of a new family: makes the family key and this device's keys. */
  async createFamily(args: {name: string; relation: string; deviceName: string; password: string}): Promise<Session> {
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
    return session;
  }

  /**
   * Master password fallback. The wrong-try count is saved before the slow
   * check, so closing the app mid-check does not reset it. On the third wrong
   * password everything on this device is erased (decided 7 Dec).
   */
  async unlockWithPassword(password: string): Promise<UnlockResult> {
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file) return {ok: false, wrong: MAX_PASSWORD_TRIES, erased: true};
    const before = await this.wrongPasswords();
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
      if (wrong >= MAX_PASSWORD_TRIES) {
        await this.erase();
        return {ok: false, wrong, erased: true};
      }
      return {ok: false, wrong, erased: false};
    }
    await this.kv.set(K.wrong, 0);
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
    return {ok: true, session: await this.startSession(deviceSecret, file)};
  }

  /** Erases everything Potli keeps on this device. The family copy is not touched. */
  async erase(): Promise<void> {
    await this.kv.destroy();
  }

  private async startSession(deviceSecret: Uint8Array, file: DeviceFile): Promise<Session> {
    const id = deviceIdentity(deviceSecret);
    const fk = openFamilyKey(fromB64(file.familyKey), id);
    const keys = familyKeys(fk);
    wipe(fk);
    const log = (await this.kv.get<DeviceEntry[]>(K.log)) ?? [];
    return new Session(this.kv, deviceSecret, id, keys, file.memberId, file.deviceName, log);
  }

  /** @internal used by Session to add the fingerprint lock. */
  async _savePasskey(deviceSecret: Uint8Array, prfKey: Uint8Array, record: PasskeyRecord): Promise<void> {
    const file = await this.kv.get<DeviceFile>(K.device);
    if (!file) throw new Error('No device file');
    await this.kv.set(K.device, {...file, passkey: record, byPasskey: seal(prfKey, deviceSecret, WRAP.passkey)});
  }
}

export interface LoadResult {
  members: Member[];
  items: Item[];
  /** Entries refused because their signature, author or permission did not check out. */
  refused: number;
}

/**
 * An unlocked Potli. Holds keys only in memory; `close()` overwrites them
 * (review F13). Every write is signed by this device.
 */
export class Session {
  private closed = false;
  readonly devices: Map<string, ActiveDevice>;
  readonly logProblem: number | null;

  private kv: KV;
  private deviceSecret: Uint8Array;
  private keys: FamilyKeys;
  readonly identity: DeviceIdentity;
  readonly memberId: string;
  readonly deviceName: string;
  readonly deviceLog: DeviceEntry[];

  constructor(kv: KV, deviceSecret: Uint8Array, identity: DeviceIdentity, keys: FamilyKeys, memberId: string, deviceName: string, deviceLog: DeviceEntry[]) {
    this.kv = kv;
    this.deviceSecret = deviceSecret;
    this.identity = identity;
    this.keys = keys;
    this.memberId = memberId;
    this.deviceName = deviceName;
    this.deviceLog = deviceLog;
    const check = verifyDeviceLog(deviceLog);
    this.devices = check.active;
    this.logProblem = check.ok ? null : check.badIndex;
  }

  private live() {
    if (this.closed) throw new Error('Potli is locked');
  }

  async load(): Promise<LoadResult> {
    this.live();
    let members: Member[] = [];
    const items: Item[] = [];
    let refused = 0;
    for (const key of await this.kv.keys(K.rec)) {
      const env = await this.kv.get<Envelope>(key);
      if (!env) continue;
      const r = openRecord<unknown>(env, this.keys.recordKey, this.devices);
      if (!r.ok) {
        refused++;
        continue;
      }
      if (env.kind === 'members') members = r.body as Member[];
      else {
        const item = r.body as Item;
        // The stored copy must itself respect the owner rule (it was checked against the version before when it arrived).
        if (item.id !== env.id) refused++;
        else items.push(item);
      }
    }
    return {members, items, refused};
  }

  private async current(id: string): Promise<{env: Envelope; body: unknown; authorMember: string} | null> {
    const env = await this.kv.get<Envelope>(K.rec + id);
    if (!env) return null;
    const r = openRecord<unknown>(env, this.keys.recordKey, this.devices);
    return r.ok ? {env, body: r.body, authorMember: r.authorMember} : null;
  }

  /** Saves a new or changed entry. Refuses if this member may not change it. */
  async saveItem(item: Item): Promise<void> {
    this.live();
    const prev = await this.current(item.id);
    const before = prev ? (prev.body as Item) : undefined;
    if (!changeAllowed(before, item, this.memberId)) throw new Error('Only the owner or caretaker can change this entry.');
    const env = sealRecord({kind: 'item', id: item.id, version: (prev?.env.version ?? 0) + 1, body: item, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + item.id, env);
  }

  async saveMembers(members: Member[]): Promise<void> {
    this.live();
    const prev = await this.current(MEMBERS_ID);
    const env = sealRecord({kind: 'members', id: MEMBERS_ID, version: (prev?.env.version ?? 0) + 1, body: members, ...this.keys, device: this.identity});
    await this.kv.set(K.rec + MEMBERS_ID, env);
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
    wipe(this.deviceSecret, this.keys.recordKey, this.keys.blindKey, this.identity.signSecretKey, this.identity.boxSecretKey);
  }
}
