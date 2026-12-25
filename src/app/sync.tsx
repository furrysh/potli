import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {applyUpdate, updateWaiting} from './update';
import {goToGoogle, rememberGoogleAccount, takeArrival, wakeGoogle, type GoogleAccess, type GooglePurpose} from '../google/auth';
import {GOOGLE, googleReady} from '../google/config';
import {backupFolderName, canOpenDocs, createFamilyFiles, DriveError, docStore, familyRemote, folderName, Drive, knownIds, leftovers, listAccess, quietSince, oneFile, removeAccess, shareFamily, type DriveAccess, type DriveFiles} from '../google/drive';
import {peekOtherFamilies, SETTING} from '../vault/families';
import {syncOnce, type SyncResult} from '../sync/engine';
import {fetchDoc, mergeShelves, resendMissing, sendDocs} from '../docs/shelves';
import {lockDoc, unlockDoc} from '../docs/lock';
import type {DocRef} from '../logic/types';
import type {PackedRemote, Remote} from '../sync/remote';
import {heirLinkCopy, heirPartIsStale, heirSnapshot, makeHeirPart} from '../sync/heir';
import {wipe} from '../crypto/sodium';
import {linkCheckDue, linkHealthFor, nextLinkCheck, type LinkCheck, type LinkHealth} from '../sync/linkHealth';
import {moveToOneFile} from '../sync/move';
import {numberBackup, readBackupDay} from '../sync/backupNo';
import {copyToMirror, MIRROR_NOTE_EVERY_MS, readMirror, type MirrorInfo, type MirrorKept} from '../sync/mirror';
import {checkBackupText, checkDue, isStale, type BackupCheckMark} from '../sync/backupCheck';
import type {Session, Vault} from '../vault/vault';
import {readLeaving, leaveNote, leaveNoteValid, type LeaveNote} from '../sync/leaving';
import {accountNote, accountsToRemove, readAccounts, verifiedAccounts} from '../sync/accounts';
import {waitingCount, type SyncedIndex} from '../sync/waiting';
import {t} from '../i18n';
import {phrase} from '../i18n/phrase';

export const DRIVE_FILES_KEY = 'driveFiles';
const LAST_SYNC_KEY = 'lastSync';
/** Each entry's fingerprint at the last good update, to tell which changes are still waiting. */
const SYNCED_KEY = 'syncedIndex';
const BACKUP_NO_KEY = 'backupNo';
/** Where the family's second backup is (from the family file), kept for when the family file can't be reached. */
const MIRROR_INFO_KEY = 'mirrorInfo';
/** Only on the phone whose Google account holds the second backup. */
const MIRROR_KEY = 'mirrorKept';
/** When this phone last tried to start the second backup by itself (once a day at most). */
const AUTO_BACKUP_KEY = 'autoBackupTried';
/** Only on the phone that keeps the second backup: its last monthly check (sync/backupCheck.ts). */
const BACKUP_CHECK_KEY = 'backupCheck';
/** Since when the family copy could not be reached (cleared once it can be again). */
const LOST_SINCE_KEY = 'mainLostSince';
/** How long the family copy stays out of reach before the family moves to the second backup (a Google outage passes sooner). */
export const SWITCH_AFTER_MS = 3 * 24 * 60 * 60_000;
/** Old versions of the family file are deleted at most once a day. */
let prunedAt = 0;
/** How often each phone notes in the family file that it is still in touch. */
const SEEN_EVERY_MS = 12 * 60 * 60_000;
/** Set by the last setup step: start keeping the safe copy in Google Drive once Potli opens. */
let connectWhenOpen = false;
export function connectWhenPotliOpens(): void {
  connectWhenOpen = true;
}
/**
 * The recovery sheet's link copy that this phone's Google account made: its Drive
 * id, and when it was made or reused for a sheet.
 */
const RECOVERY_FILE_KEY = 'recoveryFile';
interface RecoveryFileKept {
  file: string;
  at: number;
}
/** Old files are looked for at most once an hour (one Drive listing). */
let tidiedAt = 0;

/**
 * The Drive files and folders of the other family Potlis on this phone. Tidying one
 * family's Drive never touches them, even when both families use the same Google account.
 */
async function otherFamiliesFiles(): Promise<string[]> {
  const out: string[] = [];
  for (const [files, kept] of await peekOtherFamilies([SETTING + DRIVE_FILES_KEY, SETTING + MIRROR_KEY]).catch(() => [])) {
    const f = files as DriveFiles | undefined;
    const k = kept as MirrorKept | null | undefined;
    if (f) out.push(f.folder, f.next ?? '', f.nextDocs ?? '', ...knownIds(f));
    if (k) out.push(k.folder, k.file);
  }
  return out.filter((x): x is string => typeof x === 'string' && !!x);
}

/**
 * What this phone last wrote to the newest sheet's link copy, or when Google last
 * refused it (only phones signed in to the Google account that made the copy may
 * write it; the others try again once a day, in case they moved to that account).
 */
const LINK_SENT_KEY = 'recoveryLinkSent';
interface LinkSent {
  file: string;
  mark?: string;
  refusedAt?: number;
}
const LINK_RETRY_MS = 24 * 60 * 60_000;
/** What this phone last found when it looked at the link copy (sync/linkHealth.ts). */
const LINK_CHECK_KEY = 'recoveryLinkCheck';

/**
 * Keeps the heir's copy for the Family Recovery Sheet up to date in the family file
 * (sync/heir.ts): written again only when the sheet or the register changed. Any
 * phone signed in to the Google account that made the sheet's link copy keeps that
 * up to date too, so the sheet keeps working when the phone that printed it is lost.
 * The phone that made it moves it to the Drive bin once a newer sheet has its own.
 * Returns the mark the link copy should carry, for the check below.
 */
async function keepHeirCopy(session: Session, vault: Vault, drive: Drive, file: PackedRemote): Promise<string | null> {
  const r = await session.load();
  if (!r.recovery) return null;
  const snapshot = heirSnapshot({family: r.profile?.name ?? '', members: r.members, items: r.items});
  const key = session.heirKey(r.recovery.publicKey);
  try {
    if (heirPartIsStale(await file.read('heir'), snapshot, key, r.recovery.publicKey)) await file.write('heir', makeHeirPart(snapshot, key, r.recovery.publicKey));
  } finally {
    wipe(key);
  }
  const kept = (await vault.setting<RecoveryFileKept>(RECOVERY_FILE_KEY)) ?? null;
  // A newer sheet (made on another phone, or without a link) replaced the one this phone's copy was for.
  if (kept && r.recovery.file !== kept.file && Date.parse(r.recovery.madeAt) > kept.at) {
    await drive.trash(kept.file).catch(() => undefined);
    await vault.saveSetting(RECOVERY_FILE_KEY, null);
  }
  const target = r.recovery.file;
  if (!target) return null;
  const heir = await file.read('heir');
  if (!heir) return null;
  const link = heirLinkCopy(heir, await file.read('docs'), snapshot.items.flatMap(i => (i.docs ?? []).map(d => d.id)));
  const sentAll = (await vault.setting<LinkSent>(LINK_SENT_KEY)) ?? null;
  const sent = sentAll?.file === target ? sentAll : null;
  if (sent?.mark === link.mark) return link.mark;
  if (sent?.refusedAt && Date.now() - sent.refusedAt < LINK_RETRY_MS) return link.mark;
  try {
    await drive.update(target, link.text);
    await drive.setLinkMark(target, link.mark);
    await vault.saveSetting(LINK_SENT_KEY, {file: target, mark: link.mark} satisfies LinkSent);
  } catch (e) {
    // Another Google account's file (or gone): the check below tells the family if no phone keeps it.
    if (e instanceof DriveError && (e.status === 403 || e.status === 404)) await vault.saveSetting(LINK_SENT_KEY, {file: target, refusedAt: Date.now()} satisfies LinkSent);
    else throw e;
  }
  return link.mark;
}

/**
 * Now and then, looks at the newest sheet's link copy the way the person who takes
 * over would reach it (no sign-in), to tell the family when the paper needs printing
 * again. A failed look (no signal, Google busy) changes nothing.
 */
async function checkLinkCopy(session: Session, vault: Vault, expected: string | null): Promise<LinkCheck | null> {
  const prev = (await vault.setting<LinkCheck>(LINK_CHECK_KEY)) ?? null;
  const target = (await session.load()).recovery?.file;
  if (!target || expected === null || !GOOGLE.apiKey) return prev;
  const now = Date.now();
  if (!linkCheckDue(prev, target, now)) return prev;
  let seen: string | null;
  try {
    seen = await Drive.publicLinkMark(target, GOOGLE.apiKey);
  } catch {
    return prev;
  }
  const next = nextLinkCheck(prev, target, seen, expected, now);
  await vault.saveSetting(LINK_CHECK_KEY, next);
  // Behind: a phone that may write it tries again at its next update.
  if (seen !== null && seen !== expected) {
    const sent = (await vault.setting<LinkSent>(LINK_SENT_KEY)) ?? null;
    if (sent?.file === target && sent.mark) await vault.saveSetting(LINK_SENT_KEY, null);
  }
  return next;
}

function readSeen(text: string | null): Record<string, string> {
  try {
    const o = JSON.parse(text ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(o).filter((e): e is [string, string] => typeof e[1] === 'string' && !Number.isNaN(Date.parse(e[1]))));
  } catch {
    return {};
  }
}

let access: GoogleAccess | null = null; // memory only (gone when Potli closes); opens only the locked family file
/** This phone's Gmail address, once Google has said it (written, signed, in the family file's "seen" part). */
let myEmail: string | null = null;

export function forgetGoogle(): void {
  access = null;
  myEmail = null;
}

export function rememberGoogle(a: GoogleAccess): void {
  access = a;
  // Remember the account, so Potli can renew the pass quietly next time it opens.
  rememberGoogleAccount();
  void new Drive(a.token)
    .whoAmI()
    .then(email => {
      if (!email) return;
      myEmail = email.trim().toLowerCase();
      rememberGoogleAccount(email);
    })
    .catch(() => undefined);
}

/**
 * Makes sure the Google pass lasts at least `minutes` more, so a task (like adding
 * a phone) never has to leave for Google halfway. If not, goes to Google now and
 * returns false; Potli comes back with `purpose`.
 */
export function ensureGoogle(minutes: number, purpose: GooglePurpose): boolean {
  if (googleMinutesLeft() >= minutes) return true;
  goToGoogle(purpose);
  return false;
}

/** Minutes left on the Google pass (0 if none). */
export function googleMinutesLeft(): number {
  return access ? Math.max(0, (access.expiresAt - Date.now()) / 60_000) : 0;
}

/** Renew when a locked Potli has less than this much Google pass left. */
export const RENEW_WHEN_LOCKED_MINUTES = 40;

/**
 * Going to Google means leaving the page and coming back to the lock screen, which
 * looked like a restart when it happened on a tap of Sync now an hour after opening.
 * So the pass is renewed while Potli is locked and out of sight anyway (screen off,
 * another app), quietly, when less than 40 minutes are left. The next unlock then
 * has a fresh hour. A new release of Potli that came in the background takes over
 * at the same moment (app/update.ts). Mounted only while locked.
 */
export function RenewWhileLocked(): null {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (t) clearTimeout(t);
      t = undefined;
      if (document.visibilityState !== 'hidden') return;
      // A moment later, so the open page and typing are saved first (app/draft.tsx).
      t = setTimeout(() => {
        if (document.visibilityState !== 'hidden') return;
        // A new release of Potli takes over now (opening again also renews Google).
        void updateWaiting().then(waiting => {
          if (waiting) void applyUpdate();
          else if (navigator.onLine && googleMinutesLeft() < RENEW_WHEN_LOCKED_MINUTES) void wakeGoogle(60_000);
        });
      }, 1500);
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      if (t) clearTimeout(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return null;
}

function tokenValid(): boolean {
  return !!access && access.expiresAt > Date.now();
}

/**
 * Gets a Drive token. When there is none and `interactive` is set (call from a tap),
 * Potli goes to Google sign-in in this window and carries on with `purpose` when it
 * comes back, so this never resolves in that case.
 */
export async function driveToken(interactive: boolean, purpose: GooglePurpose = {kind: 'sync'}): Promise<string | null> {
  if (tokenValid()) return access!.token;
  if (!interactive || !googleReady()) return null;
  goToGoogle(purpose);
  return new Promise<never>(() => {});
}

/** Adding a Gmail address: done, Google knows no such account, or it did not work. */
export type ShareResult = 'ok' | 'not-google' | 'failed';

export type SyncStatus =
  | {state: 'not-set-up'}
  | {state: 'not-connected'}
  | {state: 'idle' | 'working'; copy: number; lastSync: number | null}
  | {state: 'problem'; message: string; copy: number};

interface SyncApi {
  status: SyncStatus;
  files: DriveFiles | null;
  /** First phone: create the family files in this Google account. */
  connect(fromHome?: boolean): Promise<boolean>;
  /** Google Drive could be used but nothing is kept there yet: the family's entries are only on this phone. */
  driveOff: boolean;
  /** What happened after coming back from Google sign-in, shown in Settings. */
  googleMessage: {ok: boolean; text: string} | null;
  /** Set once Potli is back from a successful Google sign-in, with what it went for. */
  backFrom: GooglePurpose['kind'] | null;
  /** Sync now; `interactive` allows the Google sign-in window. */
  syncNow(interactive: boolean, extraSealedKeys?: Record<string, string>): Promise<SyncResult | null>;
  shareWith(email: string): Promise<ShareResult>;
  remote(interactive: boolean): Promise<Remote | null>;
  /** Documents live in the family file, so they are on wherever Drive is; older families may need one pick. */
  docs: 'off' | 'needs-pick' | 'ready';
  /** Asks Google for the family's moved file (older families); `fromHome` returns to Home afterwards. */
  allowDocs(fromHome?: boolean): void;
  /** Locks pages as a new document (kept here, sent at the next update); returns its reference for the entry. */
  lockPages(name: string, pages: string[]): Promise<DocRef>;
  /** Opens a document: from this phone, or from Google Drive (may go to Google sign-in for `itemId`). */
  openDoc(ref: DocRef, itemId: string, interactive: boolean): Promise<string[] | 'needs-google' | 'missing'>;
  dropDoc(id: string): Promise<void>;
  /** Renames the family folder in Drive after the family (only the phone that made it). */
  renameFolder(family: string): Promise<boolean>;
  /** Who can open the family copy in Google Drive; null until read. */
  people: DriveAccess[] | null;
  peopleProblem: string | null;
  /** Read the list; `interactive` allows going to Google sign-in. */
  loadPeople(interactive: boolean): Promise<void>;
  removePerson(a: DriveAccess): Promise<boolean>;
  /**
   * Takes the Google accounts of phones that just left off the backup, by itself:
   * each phone's own signed note says its Gmail address, and an address that a
   * phone staying in the family also uses is kept. 'ask' when Potli cannot tell
   * (a phone on an older Potli, no signal): then the family chooses.
   */
  removeGoogleOf(gone: {deviceId: string; signPublicKey: string}[]): Promise<'removed' | 'none' | 'ask'>;
  /** Documents on this phone not yet in Google Drive. */
  waitingDocs: number;
  /** Entries added, changed or deleted on this phone since the family copy last took them. */
  waitingChanges: number;
  /** Counts them again now (before erasing, say). */
  countWaiting(): Promise<number>;
  /** The latest backup's number, like 20261209-3 (date, then that day's count). */
  backupNo: string | null;
  /** When each phone last updated the family copy (ISO time), by device id. */
  seen: Record<string, string>;
  /** Takes a phone out of the family and updates the family copy. */
  removePhone(deviceId: string): Promise<boolean>;
  /** Erase from Settings: leaves a signed note so the other phones take this one off the list. */
  leave(): Promise<void>;
  /** The family's second backup in another member's Google Drive, if someone keeps one. */
  backup: MirrorInfo | null;
  /** This phone's Google account keeps the second backup. */
  keepsBackup: boolean;
  /** The family file could not be reached at the last update (deleted, or its Google account gone). */
  mainLost: boolean;
  /** Starts the second backup in this phone's Google account (must not be the family file's own account). */
  keepBackup(): Promise<'ok' | 'same-account' | 'failed'>;
  /** Makes the second backup the family copy (when the first is lost). May go to Google to pick it. */
  switchToBackup(): Promise<boolean>;
  /** The family copy has been out of reach for days and a second backup exists: this phone needs one step to move to it. */
  backupMoved: boolean;
  /** On the phone that keeps the second backup: when it last checked that the copy opens, and how that went. */
  backupCheck: BackupCheckMark | null;
  /**
   * The Drive file for a new recovery sheet's link: this phone's own from before, or
   * a new one, open to anyone with its id. Null when Google refused (some work and
   * school accounts do not allow links); the sheet then works the older way.
   */
  recoveryFile(): Promise<string | null>;
  /** Whether the newest recovery sheet's QR link still works and is kept up to date. */
  recoveryLink: LinkHealth;
}

const Ctx = createContext<SyncApi | null>(null);

const PROBLEM: Record<string, string> = {
  'older-copy': phrase('An older family copy was found in Google Drive and ignored. Someone may have put an old copy back. Nothing on this phone changed.'),
  'bad-signature': phrase('The family copy in Google Drive was changed by someone outside the family. Potli ignored it. Nothing on this phone changed.'),
  'bad-device-list': phrase('The family copy lists a phone that no family member added. Potli ignored it. Nothing on this phone changed.'),
  'not-on-list': phrase('This phone has been removed from the family.'),
  unreadable: phrase('The family copy in Google Drive could not be read. Nothing on this phone changed.'),
};

export function SyncProvider({session, vault, onChanged, onRemoved, children}: {session: Session; vault: Vault; onChanged(): void; onRemoved(): void; children: ReactNode}) {
  const [files, setFiles] = useState<DriveFiles | null>(null);
  const [status, setStatus] = useState<SyncStatus>(googleReady() ? {state: 'not-connected'} : {state: 'not-set-up'});
  const [loaded, setLoaded] = useState(false);
  const [listed, setShelves] = useState<string[]>([]);
  // Documents sit inside the one family file; older families' own document files are listed (signed) until moved.
  const main = files?.main;
  const shelves = useMemo(() => (listed.length ? listed : main ? [main] : []), [listed, main]);
  const readShelves = useCallback(async () => setShelves((await session.load()).docShelves), [session]);
  const [seen, setSeen] = useState<Record<string, string>>({});
  const [backupNo, setBackupNo] = useState<string | null>(null);
  const [waitingDocs, setWaitingDocs] = useState(0);
  const [waitingChanges, setWaitingChanges] = useState(0);
  const countWaiting = useCallback(async () => {
    const n = waitingCount(await session.envelopes(), (await vault.setting<SyncedIndex>(SYNCED_KEY)) ?? null);
    setWaitingChanges(n);
    return n;
  }, [session, vault]);
  const [backup, setBackup] = useState<MirrorInfo | null>(null);
  const [kept, setKept] = useState<MirrorKept | null>(null);
  const [backupCheck, setBackupCheck] = useState<BackupCheckMark | null>(null);
  const keptRef = useRef(kept);
  useEffect(() => {
    keptRef.current = kept;
  }, [kept]);
  const [mainLost, setMainLost] = useState(false);
  const [lostSince, setLostSince] = useState<number | null>(null);
  /** Notes when the family copy went out of reach (or clears it), kept across restarts. */
  const noteLost = useCallback(
    async (lost: boolean) => {
      const was = (await vault.setting<number | null>(LOST_SINCE_KEY)) ?? null;
      const since = lost ? (was ?? Date.now()) : null;
      if (since !== was) await vault.saveSetting(LOST_SINCE_KEY, since);
      setLostSince(since);
    },
    [vault],
  );
  const [linkHealth, setLinkHealth] = useState<LinkHealth>('ok');
  useEffect(() => {
    void (async () => setLinkHealth(linkHealthFor((await vault.setting<LinkCheck>(LINK_CHECK_KEY)) ?? null, (await session.load()).recovery?.file)))().catch(() => undefined);
  }, [session, vault]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const f = (await vault.setting<DriveFiles>(DRIVE_FILES_KEY)) ?? null;
      const copy = await session.lastSeenCopy();
      const sh = (await session.load()).docShelves;
      const last = (await vault.setting<number>(LAST_SYNC_KEY)) ?? null;
      const no = (await vault.setting<string>(BACKUP_NO_KEY)) ?? null;
      const mi = (await vault.setting<MirrorInfo | null>(MIRROR_INFO_KEY)) ?? null;
      const mk = (await vault.setting<MirrorKept | null>(MIRROR_KEY)) ?? null;
      const ls = (await vault.setting<number | null>(LOST_SINCE_KEY)) ?? null;
      const bc = (await vault.setting<BackupCheckMark | null>(BACKUP_CHECK_KEY)) ?? null;
      if (!alive) return;
      setBackupCheck(bc);
      setLostSince(ls);
      if (ls) setMainLost(true);
      setBackup(mi);
      setKept(mk);
      setBackupNo(no);
      setShelves(sh);
      setFiles(f);
      setLoaded(true);
      if (f && googleReady()) setStatus({state: 'idle', copy, lastSync: last});
    })();
    return () => {
      alive = false;
    };
  }, [vault, session]);

  const remote = useCallback(
    async (interactive: boolean, purpose: GooglePurpose = {kind: 'addPhone'}) => {
      if (!files) return null;
      const token = await driveToken(interactive, purpose);
      return token ? familyRemote(new Drive(token), files) : null;
    },
    [files],
  );

  /**
   * Notes in the family file when this phone last updated (twice a day at most),
   * so Family and phones can show a phone that went quiet. Once every phone of the
   * family uses the one file, the phone that made the folder clears out the old files.
   */
  const syncNowRef = useRef<((interactive: boolean) => Promise<unknown>) | null>(null);
  /** Every phone's checked Gmail address seen this time Potli was open, kept after a phone leaves. */
  const accountsSeen = useRef<Record<string, string>>({});
  const noteSeen = useCallback(
    async (drive: Drive, f: DriveFiles, at: number) => {
      const file = oneFile(drive, f.main!);
      const text = await file.read('seen');
      const map = readSeen(text);
      let leaving = readLeaving(text);
      // A phone erased from its own Settings left a signed note: take it off the list for it.
      let removed = false;
      for (const n of leaving) {
        const d = session.devices.get(n.deviceId);
        if (d && n.deviceId !== session.identity.deviceId && leaveNoteValid(n, d.signPublicKey)) {
          await session.removeDevice(n.deviceId).catch(() => undefined);
          removed = true;
          // Their last phone: their name leaves the list too (kept for their entries' names).
          const {members} = await session.load();
          const who = members.find(m => m.id === d.memberId);
          if (who && !who.leftAt && !who.caretakerId && who.id !== session.memberId && ![...session.devices.values()].some(x => x.memberId === who.id))
            await session.saveMembers(members.map(m => (m.id === who.id ? {...m, leftAt: new Date().toISOString()} : m.caretakerId === who.id ? {...m, caretakerId: session.memberId} : m))).catch(() => undefined);
        }
      }
      const before = leaving.length;
      leaving = leaving.filter(n => session.devices.has(n.deviceId));
      for (const id of Object.keys(map)) if (!session.devices.has(id)) delete map[id];
      // Each phone's Gmail address, so a person's Google access can go when they leave.
      if (!myEmail) myEmail = (await drive.whoAmI().catch(() => '')).trim().toLowerCase() || null;
      let accounts = readAccounts(text).filter(n => session.devices.has(n.deviceId));
      const known = verifiedAccounts(accounts, session.devices);
      Object.assign(accountsSeen.current, known);
      const me = session.identity.deviceId;
      const accountsBefore = readAccounts(text).length;
      if (myEmail && known[me] !== myEmail) {
        accounts = [...accounts.filter(n => n.deviceId !== me), accountNote(me, myEmail, at, b => session.signAsDevice(b))];
        accountsSeen.current[me] = myEmail;
      }
      const mine = map[me];
      if (!mine || at - Date.parse(mine) > SEEN_EVERY_MS || leaving.length !== before || accounts.length !== accountsBefore || (myEmail && known[me] !== myEmail)) {
        map[me] = new Date(at).toISOString();
        await file.write('seen', JSON.stringify({...map, ...(leaving.length ? {leaving} : {}), ...(accounts.length ? {accounts} : {})}));
      }
      if (removed) {
        onChanged();
        setTimeout(() => void syncNowRef.current?.(false), 500);
      }
      setSeen(map);
      // Tidy Drive once an hour, so nothing needs a button: old files in the family folder once
      // every phone has moved on, and Potli folders from earlier tries that have sat unchanged for a week.
      if (f.folder && Date.now() - tidiedAt > 60 * 60_000) {
        tidiedAt = Date.now();
        const allSeen = [...session.devices.keys()].every(id => map[id]);
        const k = keptRef.current;
        const all = await drive.ownPotliFiles();
        // The recovery sheet's link copy stays, wherever it is (a phone of the same account may have made it).
        const linkCopies = [(await session.load()).recovery?.file ?? '', (await vault.setting<RecoveryFileKept>(RECOVERY_FILE_KEY))?.file ?? ''].filter(Boolean);
        const {inFolder, elsewhere} = leftovers(all, f, allSeen, [...(k ? [k.file, k.folder] : []), ...linkCopies, ...(await otherFamiliesFiles())]);
        for (const x of [...inFolder, ...quietSince(elsewhere, all, Date.now())]) await drive.trash(x.id).catch(() => undefined);
        if (inFolder.length && (f.files || f.docs?.length)) {
          const tidy: DriveFiles = {folder: f.folder, main: f.main};
          await vault.saveSetting(DRIVE_FILES_KEY, tidy);
          setFiles(tidy);
        }
      }
    },
    [session, vault, onChanged],
  );

  const myName = useCallback(async () => (await session.load()).members.find(m => m.id === session.memberId)?.name ?? session.deviceName, [session]);

  /**
   * The second backup is open to exactly the Google accounts that can open the
   * family copy: accounts added there are added here, accounts removed there are
   * removed here (its own owner always stays).
   */
  const shareMirror = useCallback(async (drive: Drive, f: DriveFiles, folder: string) => {
    const want = new Set((await listAccess(drive, f)).filter(a => a.kind === 'user' && a.email).map(a => a.email));
    const perms = await drive.permissions(folder);
    const have = new Set(perms.map(p => (p.emailAddress ?? '').toLowerCase()));
    for (const email of want) if (!have.has(email)) await drive.shareWith(folder, email).catch(() => undefined);
    for (const p of perms) if (p.role !== 'owner' && !want.has((p.emailAddress ?? '').toLowerCase())) await drive.removePermission(folder, p.id).catch(() => undefined);
  }, []);

  /**
   * After each update: learns where the second backup is, and on the phone that
   * keeps it, copies the family file across (every 15 minutes at most, only when
   * it changed). Old versions Drive keeps are deleted once a day.
   */
  const keepMirror = useCallback(
    async (drive: Drive, f: DriveFiles) => {
      const file = oneFile(drive, f.main!);
      const info = readMirror(await file.read('mirror'));
      const shown = info && info.file !== f.main ? info : null;
      setBackup(shown);
      await vault.saveSetting(MIRROR_INFO_KEY, shown);
      let k = (await vault.setting<MirrorKept | null>(MIRROR_KEY)) ?? null;
      // Switched to it, or another phone keeps it now: this phone stops copying.
      if (k && (k.file === f.main || (info && info.deviceId !== session.identity.deviceId))) {
        // Two phones started one at the same time: this one's copy is not needed, so it goes.
        if (k.file !== f.main && info && info.file !== k.file) await drive.trash(k.folder).catch(() => undefined);
        await vault.saveSetting(MIRROR_KEY, null);
        setKept(null);
        k = null;
      }
      if (Date.now() - prunedAt > 24 * 60 * 60_000) {
        prunedAt = Date.now();
        await drive.pruneVersions(f.main!).catch(() => 0);
        if (k) await drive.pruneVersions(k.file).catch(() => 0);
      }
      if (!k) return;
      const done = await copyToMirror(drive, f.main!, k);
      if (!done) return;
      await vault.saveSetting(MIRROR_KEY, done);
      setKept(done);
      if (!info || Date.now() - Date.parse(info.at) > MIRROR_NOTE_EVERY_MS) {
        const note: MirrorInfo = {file: k.file, deviceId: session.identity.deviceId, by: await myName(), at: new Date(done.at).toISOString()};
        await file.write('mirror', JSON.stringify(note));
        setBackup(note);
        await vault.saveSetting(MIRROR_INFO_KEY, note);
      }
      await shareMirror(drive, f, k.folder).catch(() => undefined);
    },
    [session, vault, myName, shareMirror],
  );

  /**
   * Makes the second backup in this phone's Google account. Not in the account that
   * holds the family copy: losing that account would lose both.
   */
  const startBackup = useCallback(
    async (drive: Drive, f: DriveFiles): Promise<'ok' | 'same-account' | 'failed'> => {
      if (!f.main) return 'failed';
      try {
        const owner = (await listAccess(drive, f)).find(a => a.role === 'owner');
        const me = (await drive.whoAmI()).toLowerCase();
        if (owner && me && owner.email === me) return 'same-account';
        const folder = await drive.createFolder(backupFolderName((await session.load()).profile?.name));
        const file = await drive.createFile('potli-family-backup', folder, (await drive.read(f.main)) ?? '');
        const k: MirrorKept = {folder, file, version: await drive.version(f.main).catch(() => ''), at: Date.now()};
        await vault.saveSetting(MIRROR_KEY, k);
        setKept(k);
        const note: MirrorInfo = {file, deviceId: session.identity.deviceId, by: await myName(), at: new Date(k.at).toISOString()};
        await oneFile(drive, f.main).write('mirror', JSON.stringify(note));
        setBackup(note);
        await vault.saveSetting(MIRROR_INFO_KEY, note);
        await shareMirror(drive, f, folder).catch(() => undefined);
        return 'ok';
      } catch {
        return 'failed';
      }
    },
    [session, vault, myName, shareMirror],
  );

  /**
   * The second backup starts by itself (Kshitij, 15 Dec: Potli decides, nobody
   * hunts for a button): the first phone on another Google account that updates
   * the family copy keeps it. Tried once a day at most, never with a Google pop-up.
   */
  const autoBackup = useCallback(
    async (drive: Drive, f: DriveFiles) => {
      if (!f.main || f.folder || keptRef.current) return;
      // A second backup nobody has updated for two weeks (its phone lost, or no longer used) is taken over.
      const info = (await vault.setting<MirrorInfo | null>(MIRROR_INFO_KEY)) ?? null;
      if (info && !isStale(info)) return;
      const tried = (await vault.setting<number>(AUTO_BACKUP_KEY)) ?? 0;
      if (Date.now() - tried < 24 * 60 * 60_000) return;
      await vault.saveSetting(AUTO_BACKUP_KEY, Date.now());
      await startBackup(drive, f);
    },
    [vault, startBackup],
  );

  /**
   * The monthly backup check, on the phone that keeps the second backup
   * (sync/backupCheck.ts): open the copy as a family phone would after losing the
   * first one. If it does not open, copy again; if it still does not, start a new
   * second backup. Each try is checked the same way.
   */
  const checkMirror = useCallback(
    async (drive: Drive, f: DriveFiles) => {
      const k = keptRef.current;
      if (!f.main || !k || k.file === f.main) return;
      const before = (await vault.setting<BackupCheckMark | null>(BACKUP_CHECK_KEY)) ?? null;
      if (!checkDue(before)) return;
      const opens = async (file: string) => checkBackupText(await drive.read(file).catch(() => null), env => session.canOpen(env)).ok;
      let ok = await opens(k.file);
      if (!ok) {
        // Copy the family file across again, even if Drive says it has not changed.
        const again = await copyToMirror(drive, f.main, {...k, version: ''}, Date.now(), true).catch(() => null);
        if (again) {
          await vault.saveSetting(MIRROR_KEY, again);
          setKept(again);
        }
        ok = await opens(k.file);
      }
      if (!ok && (await startBackup(drive, f)) === 'ok') {
        const fresh = (await vault.setting<MirrorKept | null>(MIRROR_KEY)) ?? null;
        if (fresh && fresh.file !== k.file) {
          await drive.trash(k.folder).catch(() => undefined);
          ok = await opens(fresh.file);
        }
      }
      const mark: BackupCheckMark = {at: Date.now(), ok, fails: ok ? 0 : (before?.ok === false ? (before.fails ?? 1) : 0) + 1};
      await vault.saveSetting(BACKUP_CHECK_KEY, mark);
      setBackupCheck(mark);
    },
    [session, vault, startBackup],
  );

  // One sync at a time: a new request waits for the one in progress.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const syncNow = useCallback(
    (interactive: boolean, extra: Record<string, string> = {}) => {
      const run = async (): Promise<SyncResult | null> => {
        if (!files) return null;
        const copy = await session.lastSeenCopy();
        await countWaiting().catch(() => 0);
        try {
          const token = await driveToken(interactive, {kind: 'sync'});
          if (!token) return null;
          const drive = new Drive(token);
          setStatus({state: 'working', copy, lastSync: null});
          // Older families: the family copy moves into one file (see sync/move.ts).
          let f = files;
          if (!f.main && !f.next) {
            const before = (await session.load()).docShelves;
            f = await moveToOneFile(drive, f, before);
            // The phone that moved the documents tells the family through the (signed) document list.
            if (f.main && before.length && before.every(id => files.docs?.includes(id))) {
              await session.saveDocShelves([f.main]);
              setShelves([f.main]);
            }
            if (f !== files) {
              await vault.saveSetting(DRIVE_FILES_KEY, f);
              setFiles(f);
            }
          }
          if (f.next) {
            setStatus({state: 'problem', message: t('One step needed: press Allow on the Home screen.'), copy});
            return null;
          }
          const r = familyRemote(drive, f);
          if (!r) return null;
          let res = await syncOnce(session, r, extra);
          if (!res.ok && res.problem === 'not-on-list') {
            onRemoved();
            return res;
          }
          if (res.ok) {
            const at = Date.now();
            setStatus({state: 'idle', copy: res.copy, lastSync: at});
            void vault.saveSetting(LAST_SYNC_KEY, at);
            await vault.saveSetting(SYNCED_KEY, res.index);
            await countWaiting().catch(() => 0);
            if (res.received) {
              onChanged();
              await readShelves();
            }
            // Documents that still sit in files of their own (v0.2.5-0.2.6) move into the family file,
            // so every phone needs just that one file. Done by the phone that made them.
            const sh = (await session.load()).docShelves;
            const store = docStore(drive, f);
            if (f.main && f.folder && sh.length && (sh.length > 1 || sh[0] !== f.main) && sh.every(id => canOpenDocs(f, id))) {
              await mergeShelves(store, sh, f.main);
              await session.saveDocShelves([f.main]);
              setShelves([f.main]);
              const again = await syncOnce(session, r);
              if (again.ok) res = again;
            }
            // Documents ride along: new ones go up, removed ones come out.
            const listedNow = (await session.load()).docShelves;
            const now = listedNow.length ? listedNow : f.main ? [f.main] : [];
            if (now.length && now.every(id => canOpenDocs(f, id))) {
              await resendMissing(store, now, session).catch(() => 0);
              await sendDocs(store, now, session).catch(() => 0);
              setWaitingDocs((await session.pendingDocs()).length);
            }
            if (f.main) {
              const file = oneFile(drive, f.main);
              const n = numberBackup(readBackupDay(await file.read('backups').catch(() => null)), res.copy, res.wrote, new Date(at));
              if (n.next) await file.write('backups', JSON.stringify(n.next)).catch(() => undefined);
              if (n.label) {
                setBackupNo(n.label);
                void vault.saveSetting(BACKUP_NO_KEY, n.label);
              }
              const linkMark = await keepHeirCopy(session, vault, drive, file).catch(() => null);
              const check = await checkLinkCopy(session, vault, linkMark).catch(() => null);
              setLinkHealth(linkHealthFor(check, (await session.load()).recovery?.file));
              await noteSeen(drive, f, at).catch(() => undefined);
              await keepMirror(drive, f).catch(() => undefined);
              await autoBackup(drive, f).catch(() => undefined);
              await checkMirror(drive, f).catch(() => undefined);
            }
            setMainLost(false);
            void noteLost(false).catch(() => undefined);
            void vault.markSafeCopy(true).catch(() => undefined);
          }
          // The family key changed and another family phone has yet to hand this one the new key: nothing is wrong, wait quietly.
          else if (res.problem === 'waiting-key') setStatus({state: 'idle', copy, lastSync: (await vault.setting<number>(LAST_SYNC_KEY)) ?? null});
          else setStatus({state: 'problem', message: t(PROBLEM[res.problem]), copy});
          return res;
        } catch (e) {
          // Gone (deleted, or its Google account closed) or no longer shared with this account.
          const lost = e instanceof DriveError && (e.status === 404 || e.status === 403);
          setMainLost(lost);
          if (lost) void noteLost(true).catch(() => undefined);
          // Gone: until a copy is kept again, wrong passwords make the phone wait instead of erasing it.
          if (lost) void vault.markSafeCopy(false).catch(() => undefined);
          setStatus({state: 'problem', message: lost ? t('The family copy in Google Drive cannot be reached.') : t('Could not reach Google Drive. Your entries on this phone are fine; Potli will try again.'), copy});
          return null;
        }
      };
      const next = queue.current.then(run, run);
      queue.current = next;
      return next;
    },
    [files, session, vault, onChanged, onRemoved, readShelves, noteSeen, keepMirror, autoBackup, checkMirror, noteLost, countWaiting],
  );
  useEffect(() => {
    syncNowRef.current = syncNow;
  }, [syncNow]);

  const leave = useCallback(async () => {
    if (!files?.main || !tokenValid()) return;
    const file = oneFile(new Drive(access!.token), files.main);
    const work = (async () => {
      const text = await file.read('seen');
      const note: LeaveNote = leaveNote(session.identity.deviceId, Date.now(), b => session.signAsDevice(b));
      const others = readLeaving(text).filter(n => n.deviceId !== note.deviceId);
      const accounts = readAccounts(text);
      await file.write('seen', JSON.stringify({...readSeen(text), ...(accounts.length ? {accounts} : {}), leaving: [...others, note]}));
    })();
    // Never hold up Erase for long: with no signal, the phone is taken off when it joins again.
    await Promise.race([work.catch(() => undefined), new Promise(r => setTimeout(r, 12_000))]);
  }, [files, session]);

  const connect = useCallback(async (fromHome?: boolean) => {
    const token = await driveToken(true, fromHome ? {kind: 'connect', home: true} : {kind: 'connect'});
    if (!token) return false;
    const drive = new Drive(token);
    const f = await createFamilyFiles(drive, (await session.load()).profile?.name);
    await vault.saveSetting(DRIVE_FILES_KEY, f);
    setFiles(f);
    setStatus({state: 'idle', copy: 0, lastSync: null});
    const res = await syncOnce(session, familyRemote(drive, f)!);
    if (res.ok) {
      setStatus({state: 'idle', copy: res.copy, lastSync: Date.now()});
      await vault.saveSetting(SYNCED_KEY, res.index);
      await vault.markSafeCopy(true);
    }
    return res.ok;
  }, [vault, session]);

  const saveFiles = useCallback(
    async (f: DriveFiles) => {
      await vault.saveSetting(DRIVE_FILES_KEY, f);
      setFiles(f);
    },
    [vault],
  );
  const docs: SyncApi['docs'] = !shelves.length ? 'off' : shelves.every(id => canOpenDocs(files, id)) ? 'ready' : 'needs-pick';
  const allowDocs = useCallback(
    (fromHome?: boolean) => {
      const ids = files?.next ? [files.next] : shelves.filter(id => !canOpenDocs(files, id));
      if (ids.length) goToGoogle(fromHome ? {kind: 'docs', home: true} : {kind: 'docs'}, ids);
    },
    [files, shelves],
  );
  const lockPages = useCallback(
    async (name: string, pages: string[]) => {
      const {ref, sealed} = lockDoc(name, pages);
      await session.keepDoc(ref.id, sealed, true);
      setWaitingDocs(n => n + 1);
      return ref;
    },
    [session],
  );
  const openDoc = useCallback(
    async (ref: DocRef, itemId: string, interactive: boolean): Promise<string[] | 'needs-google' | 'missing'> => {
      let sealed = await session.keptDoc(ref.id);
      if (!sealed) {
        if (docs !== 'ready' || !files) return 'needs-google';
        const token = await driveToken(interactive, {kind: 'doc', itemId});
        if (!token) return 'needs-google';
        sealed = (await fetchDoc(docStore(new Drive(token), files), shelves, ref.id).catch(() => null)) ?? undefined;
        if (!sealed) return 'missing';
        await session.keepDoc(ref.id, sealed, false);
      }
      try {
        return unlockDoc(ref, sealed);
      } catch {
        return 'missing';
      }
    },
    [session, docs, files, shelves],
  );
  const dropDoc = useCallback(
    async (id: string) => {
      await session.dropDoc(id);
      void syncNow(false);
    },
    [session, syncNow],
  );

  const renameFolder = useCallback(
    async (family: string) => {
      if (!files?.folder || !tokenValid()) return false;
      return new Drive(access!.token).rename(files.folder, folderName(family)).then(
        () => true,
        () => false,
      );
    },
    [files],
  );

  const [people, setPeople] = useState<DriveAccess[] | null>(null);
  const [peopleProblem, setPeopleProblem] = useState<string | null>(null);
  const loadPeople = useCallback(
    async (interactive: boolean) => {
      if (!files) return;
      const token = await driveToken(interactive, {kind: 'access'});
      if (!token) return;
      try {
        setPeople(await listAccess(new Drive(token), files));
        setPeopleProblem(null);
      } catch {
        setPeopleProblem(t('Could not read who has the family copy. Try again.'));
      }
    },
    [files],
  );
  const removePerson = useCallback(
    async (a: DriveAccess) => {
      if (!files || !tokenValid()) return false;
      try {
        await removeAccess(new Drive(access!.token), files, a);
        return true;
      } catch {
        return false;
      } finally {
        await loadPeople(false);
      }
    },
    [files, loadPeople],
  );
  const removeGoogleOf = useCallback(
    async (gone: {deviceId: string; signPublicKey: string}[]): Promise<'removed' | 'none' | 'ask'> => {
      if (!files?.main || !gone.length || !tokenValid()) return 'ask';
      const drive = new Drive(access!.token);
      try {
        // Read the notes afresh, checked against the leaving phones' keys too.
        const keys = new Map<string, {signPublicKey: string}>(session.devices);
        for (const g of gone) keys.set(g.deviceId, g);
        const known = {...accountsSeen.current, ...verifiedAccounts(readAccounts(await oneFile(drive, files.main).read('seen')), keys)};
        const leavingIds = gone.map(g => g.deviceId);
        const staying = [...session.devices.keys()].filter(id => !leavingIds.includes(id));
        const {emails, unknown} = accountsToRemove(leavingIds, known, staying);
        if (unknown) return 'ask';
        const me = myEmail ?? known[session.identity.deviceId];
        const take = (await listAccess(drive, files)).filter(a => a.kind === 'user' && a.role !== 'owner' && emails.includes(a.email) && a.email !== me);
        for (const a of take) await removeAccess(drive, files, a);
        return take.length ? 'removed' : 'none';
      } catch {
        return 'ask';
      } finally {
        await loadPeople(false);
      }
    },
    [files, session, loadPeople],
  );

  /** Lets the Gmail address a new phone will use open the family copy (only from Add a phone). */
  const shareWith = useCallback(
    async (email: string): Promise<ShareResult> => {
      if (!files) return 'failed';
      const token = await driveToken(true, {kind: 'share', email});
      if (!token) return 'failed';
      try {
        const r = await shareFamily(new Drive(token), files, email);
        void loadPeople(false);
        return r;
      } catch {
        return 'failed';
      }
    },
    [files, loadPeople],
  );

  // Back from Google sign-in: keep the token in memory and finish what was started.
  const [googleMessage, setGoogleMessage] = useState<{ok: boolean; text: string} | null>(null);
  const fail = (text: string) => setGoogleMessage({ok: false, text});
  const [backFrom, setBackFrom] = useState<GooglePurpose['kind'] | null>(null);
  useEffect(() => {
    if (!loaded) return;
    const a = takeArrival('connect', 'sync', 'wake', 'share', 'addPhone', 'recovery', 'access', 'docs', 'doc');
    if (!a) return;
    // The quiet renewal on opening shows nothing if Google wanted to ask something.
    if ('failed' in a.result && a.purpose.kind === 'wake') return;
    if ('failed' in a.result) {
      fail(a.result.failed === 'cancelled' ? t('Google sign-in was closed before it finished. Try again.') : t('Google sign-in did not work. Try again.'));
      return;
    }
    rememberGoogle(a.result);
    setBackFrom(a.purpose.kind);
    void loadPeople(false);
    if (a.purpose.kind === 'connect' && !files)
      void connect()
        .catch(() => false)
        .then(ok => setGoogleMessage(ok ? {ok: true, text: t('Google Drive is connected. The family copy is ready.')} : {ok: false, text: t('Could not set up the family copy in Google Drive. Try again.')}));
    else if (a.purpose.kind === 'docs' && files) {
      // Back from picking the family's moved file and/or the document file (or from sign-in to make them).
      const picked = a.result.picked;
      {
        let f: DriveFiles = files;
        if (f.next && picked.includes(f.next)) {
          const nd = f.nextDocs && picked.includes(f.nextDocs) ? [f.nextDocs] : f.docs;
          f = {folder: f.folder, main: f.next, ...(nd ? {docs: nd} : {})};
        }
        // The moved family's single documents file arrives in the next update's document list.
        const docsOk = files.next ? true : shelves.every(id => canOpenDocs(f, id) || picked.includes(id));
        if (!files.next && shelves.length && docsOk) f = {...f, docs: shelves.filter(id => id !== f.main)};
        const done = !f.next && docsOk;
        void saveFiles(f).then(() => {
          if (done) setGoogleMessage({ok: true, text: files.next ? t('This phone is up to date.') : t('Documents are ready on this phone.')});
          else fail(t('Please select the Potli file in the Google window, then press Select.'));
          void syncNow(false);
        });
      }
    }
    else if (a.purpose.kind === 'share') {
      const email = a.purpose.email;
      void shareWith(email).then(r => setGoogleMessage(r === 'ok' ? {ok: true, text: t('Shared with {email}.', {email})} : {ok: false, text: t('Could not share. Check the Gmail address and try again.')}));
    }
    else void syncNow(false);
  }, [loaded, files, connect, shareWith, syncNow, loadPeople, shelves, saveFiles]);

  // Asked for in the last setup step: go to Google for the safe copy as soon as Potli opens.
  useEffect(() => {
    if (!loaded || !connectWhenOpen) return;
    connectWhenOpen = false;
    if (!files && googleReady()) void connect(true).catch(() => false);
  }, [loaded, files, connect]);

  // Quietly sync after unlocking and after changes, only while a token is still valid (no pop-ups).
  useEffect(() => {
    if (files && tokenValid()) {
      void syncNow(false);
      void loadPeople(false);
    }
  }, [files, syncNow, loadPeople]);

  // Keep the family copy fresh while Potli is open: every half minute, and when the phone comes back to it.
  useEffect(() => {
    if (!files) return;
    const tick = () => {
      if (tokenValid() && document.visibilityState === 'visible') void syncNow(false);
    };
    const t = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [files, syncNow]);

  const removePhone = useCallback(
    async (deviceId: string) => {
      try {
        await session.removeDevice(deviceId);
      } catch {
        return false;
      }
      onChanged();
      // The family gets a new key; the family copy hands it to the remaining phones at once (asks Google if needed).
      void syncNow(true);
      return true;
    },
    [session, onChanged, syncNow],
  );

  const keepBackup = useCallback(async (): Promise<'ok' | 'same-account' | 'failed'> => {
    if (!files?.main) return 'failed';
    const token = await driveToken(true, {kind: 'sync'});
    if (!token) return 'failed';
    return startBackup(new Drive(token), files);
  }, [files, startBackup]);

  const recoveryFile = useCallback(async (): Promise<string | null> => {
    const token = await driveToken(false);
    if (!token || !files?.main) return null;
    const drive = new Drive(token);
    const kept = (await vault.setting<RecoveryFileKept>(RECOVERY_FILE_KEY)) ?? null;
    // A new sheet: what was found about the old one no longer holds.
    await vault.saveSetting(LINK_CHECK_KEY, null);
    await vault.saveSetting(LINK_SENT_KEY, null);
    setLinkHealth('ok');
    try {
      if (kept && (await drive.isLive(kept.file))) {
        await drive.shareWithAnyone(kept.file);
        await vault.saveSetting(RECOVERY_FILE_KEY, {file: kept.file, at: Date.now()} satisfies RecoveryFileKept);
        return kept.file;
      }
    } catch {
      return null;
    }
    let file = '';
    try {
      // In the family folder on the phone that made it; joined phones cannot add files there.
      file = await drive.createFile('potli-recovery', files.folder, '');
      await drive.shareWithAnyone(file);
      await vault.saveSetting(RECOVERY_FILE_KEY, {file, at: Date.now()} satisfies RecoveryFileKept);
      return file;
    } catch {
      if (file) await drive.trash(file).catch(() => undefined);
      return null;
    }
  }, [files, vault]);

  /** After a change of family file, the recovery sheet's link copy is looked at again at the next update. */
  const lookAgainSoon = useCallback(async () => {
    const c = (await vault.setting<LinkCheck>(LINK_CHECK_KEY)) ?? null;
    if (c) await vault.saveSetting(LINK_CHECK_KEY, {...c, at: 0} satisfies LinkCheck);
  }, [vault]);

  const switchToBackup = useCallback(async () => {
    if (!files || !backup) return false;
    if (kept && kept.file === backup.file) {
      // This phone's own Google account holds it: it simply becomes the family copy.
      await lookAgainSoon();
      await vault.saveSetting(MIRROR_KEY, null);
      setKept(null);
      await vault.saveSetting(MIRROR_INFO_KEY, null);
      setBackup(null);
      await saveFiles({folder: kept.folder, main: kept.file});
      setMainLost(false);
      await noteLost(false);
      return true;
    }
    // Other phones pick it once in Google (it was shared with every family account).
    await lookAgainSoon();
    await saveFiles({folder: '', main: files.main, next: backup.file});
    goToGoogle({kind: 'docs'}, [backup.file]);
    return true;
  }, [files, backup, kept, vault, saveFiles, noteLost, lookAgainSoon]);

  // Out of reach for days: the phone that keeps the second backup moves the family to it by
  // itself. Every other phone then finds the move on Home (Google asks each to select the file once).
  const keepsTheBackup = !!kept && !!backup && kept.file === backup.file;
  const lostLong = mainLost && !!backup && lostSince !== null && Date.now() - lostSince > SWITCH_AFTER_MS;
  useEffect(() => {
    if (lostLong && keepsTheBackup) void switchToBackup().then(ok => ok && setTimeout(() => void syncNowRef.current?.(false), 500));
  }, [lostLong, keepsTheBackup, switchToBackup]);


  return <Ctx.Provider value={{status, files, connect, googleMessage, backFrom, docs, allowDocs, seen, backupNo, waitingDocs, waitingChanges, countWaiting, removePhone, leave, backup, keepsBackup: !!kept, mainLost, driveOff: loaded && !files && googleReady(), keepBackup, switchToBackup, backupMoved: lostLong && !keepsTheBackup, backupCheck, recoveryFile, recoveryLink: linkHealth, lockPages, openDoc, dropDoc, renameFolder, syncNow, shareWith, remote, people, peopleProblem, loadPeople, removePerson, removeGoogleOf}}>{children}</Ctx.Provider>;
}

export function useSync(): SyncApi {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSync outside SyncProvider');
  return s;
}
