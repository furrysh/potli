import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import {goToGoogle, takeArrival, type GoogleAccess, type GooglePurpose} from '../google/auth';
import {googleReady} from '../google/config';
import {createFamilyFiles, Drive, DriveRemote, listAccess, removeAccess, type DriveAccess, type DriveFiles} from '../google/drive';
import {syncOnce, type SyncResult} from '../sync/engine';
import {FILE_NAMES, type Remote} from '../sync/remote';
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

  useEffect(() => {
    let alive = true;
    void (async () => {
      const f = (await vault.setting<DriveFiles>(DRIVE_FILES_KEY)) ?? null;
      const copy = await session.lastSeenCopy();
      if (!alive) return;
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
      return token ? new DriveRemote(new Drive(token), files) : null;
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
          const r = await remote(interactive, {kind: 'sync'});
          if (!r) return null;
          setStatus({state: 'working', copy, lastSync: null});
          const res = await syncOnce(session, r, extra);
          if (res.ok) {
            setStatus({state: 'idle', copy: res.copy, lastSync: Date.now()});
            if (res.received) onChanged();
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
    [files, remote, session, onChanged],
  );

  const connect = useCallback(async () => {
    const token = await driveToken(true, {kind: 'connect'});
    if (!token) return false;
    const f = await createFamilyFiles(new Drive(token), FILE_NAMES);
    await vault.saveSetting(DRIVE_FILES_KEY, f);
    setFiles(f);
    setStatus({state: 'idle', copy: 0, lastSync: null});
    const res = await syncOnce(session, new DriveRemote(new Drive(token), f));
    if (res.ok) setStatus({state: 'idle', copy: res.copy, lastSync: Date.now()});
    return res.ok;
  }, [vault, session]);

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
    const a = takeArrival('connect', 'sync', 'share', 'addPhone', 'access');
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
    else if (a.purpose.kind === 'share') {
      const email = a.purpose.email;
      void shareWith(email).then(ok => setGoogleMessage(ok ? {ok: true, text: `Shared with ${email}.`} : {ok: false, text: 'Could not share. Check the Gmail address and try again.'}));
    }
    else void syncNow(false);
  }, [loaded, files, connect, shareWith, syncNow, loadPeople]);

  // Quietly sync after unlocking and after changes, only while a token is still valid (no pop-ups).
  useEffect(() => {
    if (files && tokenValid()) {
      void syncNow(false);
      void loadPeople(false);
    }
  }, [files, syncNow, loadPeople]);

  return <Ctx.Provider value={{status, files, connect, googleMessage, backFrom, syncNow, shareWith, remote, people, peopleProblem, loadPeople, removePerson}}>{children}</Ctx.Provider>;
}

export function useSync(): SyncApi {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSync outside SyncProvider');
  return s;
}
