import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import {goToGoogle, takeArrival, type GoogleAccess, type GooglePurpose} from '../google/auth';
import {googleReady} from '../google/config';
import {createFamilyFiles, familyRemote, folderName, Drive, listAccess, removeAccess, type DriveAccess, type DriveFiles} from '../google/drive';
import {syncOnce, type SyncResult} from '../sync/engine';
import {fetchDoc, makeShelves, mergeShelves, sendDocs} from '../docs/shelves';
import {lockDoc, unlockDoc} from '../docs/lock';
import type {DocRef} from '../logic/types';
import type {Remote} from '../sync/remote';
import {moveToOneFile} from '../sync/move';
import type {Session, Vault} from '../vault/vault';

export const DRIVE_FILES_KEY = 'driveFiles';

let access: GoogleAccess | null = null; // memory only; dropped on lock

export function forgetGoogle(): void {
  access = null;
}

export function rememberGoogle(a: GoogleAccess): void {
  access = a;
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

export type SyncStatus =
  | {state: 'not-set-up'}
  | {state: 'not-connected'}
  | {state: 'idle' | 'working'; copy: number; lastSync: number | null}
  | {state: 'problem'; message: string; copy: number};

interface SyncApi {
  status: SyncStatus;
  files: DriveFiles | null;
  /** First phone: create the family files in this Google account. */
  connect(): Promise<boolean>;
  /** What happened after coming back from Google sign-in, shown in Settings. */
  googleMessage: {ok: boolean; text: string} | null;
  /** Set once Potli is back from a successful Google sign-in, with what it went for. */
  backFrom: GooglePurpose['kind'] | null;
  /** Sync now; `interactive` allows the Google sign-in window. */
  syncNow(interactive: boolean, extraSealedKeys?: Record<string, string>): Promise<SyncResult | null>;
  shareWith(email: string): Promise<boolean>;
  remote(interactive: boolean): Promise<Remote | null>;
  /** Documents: off until turned on; this phone may still need to pick the document files once. */
  docs: 'off' | 'needs-pick' | 'ready';
  /** Make the family's document files (the phone that made the family copy). */
  turnOnDocs(): Promise<boolean>;
  /** One-time Google file pick so this phone can reach the document files. */
  /** Asks Google for the documents files; `fromHome` returns to Home afterwards. */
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
}

const Ctx = createContext<SyncApi | null>(null);

const PROBLEM: Record<string, string> = {
  'older-copy': 'An older family copy was found in Google Drive and ignored. Someone may have put an old copy back. Nothing on this phone changed.',
  'bad-signature': 'The family copy in Google Drive was changed by someone outside the family. Potli ignored it. Nothing on this phone changed.',
  'bad-device-list': 'The family copy lists a phone that no family member added. Potli ignored it. Nothing on this phone changed.',
  'not-on-list': 'This phone has been removed from the family.',
  unreadable: 'The family copy in Google Drive could not be read. Nothing on this phone changed.',
};

export function SyncProvider({session, vault, onChanged, children}: {session: Session; vault: Vault; onChanged(): void; children: ReactNode}) {
  const [files, setFiles] = useState<DriveFiles | null>(null);
  const [status, setStatus] = useState<SyncStatus>(googleReady() ? {state: 'not-connected'} : {state: 'not-set-up'});
  const [loaded, setLoaded] = useState(false);
  const [shelves, setShelves] = useState<string[]>([]);
  const readShelves = useCallback(async () => setShelves((await session.load()).docShelves), [session]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const f = (await vault.setting<DriveFiles>(DRIVE_FILES_KEY)) ?? null;
      const copy = await session.lastSeenCopy();
      const sh = (await session.load()).docShelves;
      if (!alive) return;
      setShelves(sh);
      setFiles(f);
      setLoaded(true);
      if (f && googleReady()) setStatus({state: 'idle', copy, lastSync: null});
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

  // One sync at a time: a new request waits for the one in progress.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const syncNow = useCallback(
    (interactive: boolean, extra: Record<string, string> = {}) => {
      const run = async (): Promise<SyncResult | null> => {
        if (!files) return null;
        const copy = await session.lastSeenCopy();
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
            if (f.main && f.docs?.length === 1 && before.length > 1) {
              await session.saveDocShelves(f.docs);
              setShelves(f.docs);
            }
            if (f !== files) {
              await vault.saveSetting(DRIVE_FILES_KEY, f);
              setFiles(f);
            }
          }
          if (f.next) {
            setStatus({state: 'problem', message: 'One step needed: press Allow on the Home screen.', copy});
            return null;
          }
          const r = familyRemote(drive, f);
          if (!r) return null;
          let res = await syncOnce(session, r, extra);
          if (res.ok) {
            setStatus({state: 'idle', copy: res.copy, lastSync: Date.now()});
            if (res.received) {
              onChanged();
              await readShelves();
            }
            // Older families had four document files: the phone that made them puts all into one.
            const sh = (await session.load()).docShelves;
            if (f.folder && sh.length > 1 && sh.every(id => f.docs?.includes(id))) {
              const folder = f.folder;
              const one = await mergeShelves(drive, sh, (name, text) => drive.createFile(name, folder, text));
              await session.saveDocShelves([one]);
              f = {...f, docs: [one]};
              await vault.saveSetting(DRIVE_FILES_KEY, f);
              setFiles(f);
              setShelves([one]);
              const again = await syncOnce(session, r);
              if (again.ok) res = again;
            }
            // Documents ride along: new ones go up, removed ones come out.
            const mine = f.docs ?? [];
            if (mine.length) await sendDocs(drive, mine, session).catch(() => 0);
          } else setStatus({state: 'problem', message: PROBLEM[res.problem], copy});
          return res;
        } catch {
          setStatus({state: 'problem', message: 'Could not reach Google Drive. Your entries on this phone are fine; Potli will try again.', copy});
          return null;
        }
      };
      const next = queue.current.then(run, run);
      queue.current = next;
      return next;
    },
    [files, session, vault, onChanged, readShelves],
  );

  const connect = useCallback(async () => {
    const token = await driveToken(true, {kind: 'connect'});
    if (!token) return false;
    const drive = new Drive(token);
    const f = await createFamilyFiles(drive, (await session.load()).profile?.name);
    f.docs = await makeShelves((name, text) => drive.createFile(name, f.folder, text));
    await session.saveDocShelves(f.docs);
    setShelves(f.docs);
    await vault.saveSetting(DRIVE_FILES_KEY, f);
    setFiles(f);
    setStatus({state: 'idle', copy: 0, lastSync: null});
    const res = await syncOnce(session, familyRemote(drive, f)!);
    if (res.ok) setStatus({state: 'idle', copy: res.copy, lastSync: Date.now()});
    return res.ok;
  }, [vault, session]);

  const saveFiles = useCallback(
    async (f: DriveFiles) => {
      await vault.saveSetting(DRIVE_FILES_KEY, f);
      setFiles(f);
    },
    [vault],
  );
  const docs: SyncApi['docs'] = !shelves.length ? 'off' : shelves.every(id => files?.docs?.includes(id)) ? 'ready' : 'needs-pick';
  const turnOnDocs = useCallback(async () => {
    if (!files?.folder || shelves.length) return false;
    const token = await driveToken(true, {kind: 'docs'});
    if (!token) return false;
    const drive = new Drive(token);
    const ids = await makeShelves((name, text) => drive.createFile(name, files.folder, text));
    await session.saveDocShelves(ids);
    setShelves(ids);
    await saveFiles({...files, docs: ids});
    void syncNow(false);
    return true;
  }, [files, shelves, session, saveFiles, syncNow]);
  const allowDocs = useCallback(
    (fromHome?: boolean) => {
      const ids = files?.next ? [files.next, ...(files.nextDocs ? [files.nextDocs] : [])] : shelves.filter(id => !files?.docs?.includes(id));
      if (ids.length) goToGoogle(fromHome ? {kind: 'docs', home: true} : {kind: 'docs'}, ids);
    },
    [files, shelves],
  );
  const lockPages = useCallback(
    async (name: string, pages: string[]) => {
      const {ref, sealed} = lockDoc(name, pages);
      await session.keepDoc(ref.id, sealed, true);
      return ref;
    },
    [session],
  );
  const openDoc = useCallback(
    async (ref: DocRef, itemId: string, interactive: boolean): Promise<string[] | 'needs-google' | 'missing'> => {
      let sealed = await session.keptDoc(ref.id);
      if (!sealed) {
        if (docs !== 'ready' || !files?.docs) return 'needs-google';
        const token = await driveToken(interactive, {kind: 'doc', itemId});
        if (!token) return 'needs-google';
        sealed = (await fetchDoc(new Drive(token), files.docs, ref.id).catch(() => null)) ?? undefined;
        if (!sealed) return 'missing';
        await session.keepDoc(ref.id, sealed, false);
      }
      try {
        return unlockDoc(ref, sealed);
      } catch {
        return 'missing';
      }
    },
    [session, docs, files],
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
        setPeopleProblem('Could not read who has the family copy. Try again.');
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

  const shareWith = useCallback(
    async (email: string) => {
      if (!files) return false;
      const token = await driveToken(true, {kind: 'share', email});
      if (!token) return false;
      try {
        await new Drive(token).shareWith(files.folder, email);
        void loadPeople(false);
        return true;
      } catch {
        return false;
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
    const a = takeArrival('connect', 'sync', 'share', 'addPhone', 'access', 'docs', 'doc');
    if (!a) return;
    if ('failed' in a.result) {
      fail(a.result.failed === 'cancelled' ? 'Google sign-in was closed before it finished. Try again.' : 'Google sign-in did not work. Try again.');
      return;
    }
    access = a.result;
    setBackFrom(a.purpose.kind);
    void loadPeople(false);
    if (a.purpose.kind === 'connect' && !files)
      void connect()
        .catch(() => false)
        .then(ok => setGoogleMessage(ok ? {ok: true, text: 'Google Drive is connected. The family copy is ready.'} : {ok: false, text: 'Could not set up the family copy in Google Drive. Try again.'}));
    else if (a.purpose.kind === 'docs' && files) {
      // Back from picking the family's moved file and/or the document file (or from sign-in to make them).
      const picked = a.result.picked;
      if (files.next || shelves.length) {
        let f: DriveFiles = files;
        if (f.next && picked.includes(f.next)) {
          const nd = f.nextDocs && picked.includes(f.nextDocs) ? [f.nextDocs] : f.docs;
          f = {folder: f.folder, main: f.next, ...(nd ? {docs: nd} : {})};
        }
        // The moved family's single documents file arrives in the next update's document list.
        const docsOk = files.next ? !files.nextDocs || !!f.docs?.includes(files.nextDocs) : shelves.every(id => f.docs?.includes(id) || picked.includes(id));
        if (!files.next && shelves.length && docsOk) f = {...f, docs: shelves};
        const done = !f.next && docsOk;
        void saveFiles(f).then(() => {
          if (done) setGoogleMessage({ok: true, text: files.next ? 'This phone is up to date.' : 'Documents are ready on this phone.'});
          else fail('Please select the Potli file in the Google window, then press Select.');
          void syncNow(false);
        });
      } else void turnOnDocs().then(ok => setGoogleMessage(ok ? {ok: true, text: 'Documents are turned on for the family.'} : {ok: false, text: 'Could not turn on documents. Try again.'}));
    }
    else if (a.purpose.kind === 'share') {
      const email = a.purpose.email;
      void shareWith(email).then(ok => setGoogleMessage(ok ? {ok: true, text: `Shared with ${email}.`} : {ok: false, text: 'Could not share. Check the Gmail address and try again.'}));
    }
    else void syncNow(false);
  }, [loaded, files, connect, shareWith, syncNow, loadPeople, shelves, saveFiles, turnOnDocs]);

  // Quietly sync after unlocking and after changes, only while a token is still valid (no pop-ups).
  useEffect(() => {
    if (files && tokenValid()) {
      void syncNow(false);
      void loadPeople(false);
    }
  }, [files, syncNow, loadPeople]);

  return <Ctx.Provider value={{status, files, connect, googleMessage, backFrom, docs, turnOnDocs, allowDocs, lockPages, openDoc, dropDoc, renameFolder, syncNow, shareWith, remote, people, peopleProblem, loadPeople, removePerson}}>{children}</Ctx.Provider>;
}

export function useSync(): SyncApi {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSync outside SyncProvider');
  return s;
}
