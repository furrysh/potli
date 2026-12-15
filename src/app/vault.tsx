import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import {cryptoReady} from '../crypto/sodium';
import {IndexedKV, type KV} from '../vault/storage';
import {Vault, type PendingJoin, type Session, type UnlockResult} from '../vault/vault';
import {chooseFamily, currentFamily, dropFamily, FAMILY_LABEL, familyCards, findFamilies, startAnotherFamily, type FamilyCard} from '../vault/families';
import type {DeviceEntry, FamilyProfile} from '../logic/types';
import {forgetOpenedScreens} from '../components/Loading';
import {forgetGoogleAccount} from '../google/auth';
import {forgetGoogle} from './sync';

/**
 * Everything else Potli left in this browser: the Google account hint and pass,
 * the look, half-done steps. Nothing secret, but none of it should stay either.
 * When other family Potlis stay on this phone, only this family's traces go.
 */
function forgetBrowserTraces(db: string, isLast: boolean): void {
  forgetGoogle();
  forgetGoogleAccount(db);
  for (const store of isLast ? [localStorage, sessionStorage] : [sessionStorage]) {
    try {
      store.clear();
    } catch {
      /* storage not available */
    }
  }
}

/** Takes an erased family off this phone's list. True if another family Potli stays on this phone. */
function leaveFamily(db: string): boolean {
  const next = dropFamily(db);
  forgetBrowserTraces(db, !next);
  return !!next;
}

/** Opens Potli afresh (on the family now chosen): every key, pass and screen of the last one is gone. */
function startAfresh(): void {
  location.reload();
}

/** The family Potli that opens now. */
const openCurrentFamily = (): Promise<KV> => IndexedKV.open(currentFamily());

export type Phase = 'starting' | 'new' | 'locked' | 'open' | 'erased' | 'broken';

interface VaultApi {
  phase: Phase;
  session: Session | null;
  /** Shown on the lock screen. */
  memberName: string | null;
  hasPasskey: boolean;
  wrongPasswords: number;
  /** The family has a copy in Google Drive: wrong passwords then erase this phone, otherwise they make it wait. */
  safeCopy: boolean;
  /** With no safe copy: no password is checked before this time (0 when there is no wait). */
  waitUntil: number;
  vault: Vault | null;
  createFamily(args: {name: string; relation: string; deviceName: string; password: string; family?: FamilyProfile}): Promise<void>;
  /** A new phone joining an existing family, once a family phone has approved it. */
  completeJoin(pending: PendingJoin, args: {log: DeviceEntry[]; sealedFamilyKey: string; password: string; approver: string}): Promise<void>;
  unlockWithPassword(password: string): Promise<UnlockResult>;
  unlockWithPasskey(): Promise<UnlockResult>;
  /** Locks now: drops every key and decrypted entry from memory. */
  lock(): void;
  erase(): Promise<void>;
  /** A family phone took this phone out of the family: erase it here and say why. */
  eraseRemoved(): Promise<void>;
  /** Why the erased screen shows: too many wrong passwords, or removed by the family. */
  erasedWhy: 'password' | 'removed';
  refresh(): Promise<void>;
  /** Moves from setup straight into the app (after the fingerprint step). */
  enter(): void;
  /** Every family Potli on this phone (one, unless someone added another). */
  families: FamilyCard[];
  /** Locks this family and opens another one on this phone. */
  switchFamily(db: string): void;
  /** Locks this family and starts setting up (or joining) another family on this phone. */
  addAnotherFamily(): Promise<void>;
  /** Gives up setting up another family and goes back to the one before. */
  cancelAnotherFamily(): Promise<void>;
  /** An erase that left other family Potlis on this phone. */
  othersStay: boolean;
}

const Ctx = createContext<VaultApi | null>(null);

export function VaultProvider({children, openKV = openCurrentFamily}: {children: ReactNode; openKV?: () => Promise<KV>}) {
  const [phase, setPhase] = useState<Phase>('starting');
  const [vault, setVault] = useState<Vault | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [info, setInfo] = useState({memberName: null as string | null, hasPasskey: false, wrongPasswords: 0, safeCopy: false, waitUntil: 0});
  const pendingSession = useRef<Session | null>(null);
  const [erasedWhy, setErasedWhy] = useState<'password' | 'removed'>('password');
  const [families, setFamilies] = useState<FamilyCard[]>([]);
  // The family this vault belongs to, and whether it was already erased and taken off the list.
  const opened = useRef(currentFamily());
  const [othersStay, setOthersStay] = useState(false);
  const hasLeft = useRef(false);
  const readFamilies = useCallback(async () => setFamilies(await familyCards().catch(() => [])), []);

  const readInfo = useCallback(async (v: Vault) => {
    setInfo({memberName: await v.memberName(), hasPasskey: await v.hasPasskey(), wrongPasswords: await v.wrongPasswords(), safeCopy: await v.hasSafeCopy(), waitUntil: await v.waitUntil()});
    return v.state();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await cryptoReady();
        await findFamilies();
        opened.current = currentFamily();
        void readFamilies();
        const v = await Vault.open(await openKV());
        const state = await readInfo(v);
        if (!alive) return;
        setVault(v);
        setPhase(state);
      } catch {
        if (alive) setPhase('broken');
      }
    })();
    return () => {
      alive = false;
    };
  }, [openKV, readInfo, readFamilies]);

  const open = useCallback((s: Session) => {
    setSession(s);
    setPhase('open');
  }, []);

  const lock = useCallback(() => {
    forgetOpenedScreens();
    // The Google pass stays (memory only): it opens only the locked family file, and
    // dropping it on every lock stopped updates until Potli was opened afresh.
    setSession(s => {
      s?.close();
      return null;
    });
    pendingSession.current?.close();
    pendingSession.current = null;
    setPhase(p => (p === 'open' ? 'locked' : p));
    if (vault) void readInfo(vault);
  }, [vault, readInfo]);

  const api: VaultApi = {
    phase,
    session,
    vault,
    ...info,
    async createFamily(args) {
      if (!vault) return;
      const s = await vault.createFamily(args);
      await readInfo(vault);
      // Stays on the setup screens (fingerprint step) until enter() is called.
      pendingSession.current = s;
      setSession(s);
    },
    async completeJoin(pending, args) {
      if (!vault) return;
      const s = await vault.completeJoin(pending, args);
      await readInfo(vault);
      pendingSession.current = s;
      setSession(s);
    },
    async unlockWithPassword(password) {
      if (!vault) return {ok: false, wrong: 0, erased: false};
      const r = await vault.unlockWithPassword(password);
      if (r.ok) open(r.session);
      else if ('erased' in r && r.erased) {
        hasLeft.current = true;
        setOthersStay(leaveFamily(opened.current));
        setPhase('erased');
      }
      await readInfo(vault).catch(() => undefined);
      return r;
    },
    async unlockWithPasskey() {
      if (!vault) return {ok: false, passkey: 'unsupported'};
      const r = await vault.unlockWithPasskey();
      if (r.ok) open(r.session);
      return r;
    },
    lock,
    async erase() {
      session?.close();
      setSession(null);
      await vault?.erase();
      const stay = hasLeft.current ? othersStay : leaveFamily(opened.current);
      hasLeft.current = true;
      // Another family Potli stays on this phone: open it.
      if (stay) return startAfresh();
      // Reopen an empty database so setup can start again.
      opened.current = currentFamily();
      hasLeft.current = false;
      const v = await Vault.open(await openKV());
      setVault(v);
      await readInfo(v);
      setPhase('new');
    },
    erasedWhy,
    async eraseRemoved() {
      session?.close();
      setSession(null);
      await vault?.erase();
      hasLeft.current = true;
      setOthersStay(leaveFamily(opened.current));
      setErasedWhy('removed');
      setPhase('erased');
    },
    async refresh() {
      if (vault) await readInfo(vault);
      await readFamilies();
    },
    enter() {
      pendingSession.current = null;
      setPhase('open');
    },
    families,
    othersStay,
    switchFamily(db) {
      if (db === opened.current) return;
      lock();
      chooseFamily(db);
      startAfresh();
    },
    async addAnotherFamily() {
      // This family's name stays readable for the switch (the only family name kept unlocked on this phone).
      if (vault && session) {
        const name = (await session.load().catch(() => null))?.profile?.name?.trim() ?? '';
        await vault.saveSetting(FAMILY_LABEL, name);
      }
      lock();
      // A setup left half-done earlier is used again rather than a new one made.
      const unfinished = families.find(f => !f.isSetUp && !f.isOpen);
      if (unfinished) chooseFamily(unfinished.db);
      else startAnotherFamily();
      startAfresh();
    },
    async cancelAnotherFamily() {
      if (phase !== 'new') return;
      const back = families.find(f => f.isSetUp && f.db !== opened.current);
      if (!back) return;
      await vault?.erase();
      dropFamily(opened.current);
      chooseFamily(back.db);
      startAfresh();
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useVault(): VaultApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVault outside VaultProvider');
  return v;
}
