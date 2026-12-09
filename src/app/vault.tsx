import {createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode} from 'react';
import {cryptoReady} from '../crypto/sodium';
import {IndexedKV, type KV} from '../vault/storage';
import {Vault, type PendingJoin, type Session, type UnlockResult} from '../vault/vault';
import type {DeviceEntry, FamilyProfile} from '../logic/types';
import {forgetOpenedScreens} from '../components/Loading';
import {forgetGoogle} from './sync';

/**
 * Everything else Potli left in this browser: the Google account hint and pass,
 * the look, half-done steps. Nothing secret, but none of it should stay either.
 */
function forgetBrowserTraces(): void {
  forgetGoogle();
  for (const store of [localStorage, sessionStorage]) {
    try {
      store.clear();
    } catch {
      /* storage not available */
    }
  }
}

export type Phase = 'starting' | 'new' | 'locked' | 'open' | 'erased' | 'broken';

interface VaultApi {
  phase: Phase;
  session: Session | null;
  /** Shown on the lock screen. */
  memberName: string | null;
  hasPasskey: boolean;
  wrongPasswords: number;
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
}

const Ctx = createContext<VaultApi | null>(null);

export function VaultProvider({children, openKV = IndexedKV.open}: {children: ReactNode; openKV?: () => Promise<KV>}) {
  const [phase, setPhase] = useState<Phase>('starting');
  const [vault, setVault] = useState<Vault | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [info, setInfo] = useState({memberName: null as string | null, hasPasskey: false, wrongPasswords: 0});
  const pendingSession = useRef<Session | null>(null);
  const [erasedWhy, setErasedWhy] = useState<'password' | 'removed'>('password');

  const readInfo = useCallback(async (v: Vault) => {
    setInfo({memberName: await v.memberName(), hasPasskey: await v.hasPasskey(), wrongPasswords: await v.wrongPasswords()});
    return v.state();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await cryptoReady();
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
  }, [openKV, readInfo]);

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
        forgetBrowserTraces();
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
      forgetBrowserTraces();
      // Reopen an empty database so setup can start again.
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
      forgetBrowserTraces();
      setErasedWhy('removed');
      setPhase('erased');
    },
    async refresh() {
      if (vault) await readInfo(vault);
    },
    enter() {
      pendingSession.current = null;
      setPhase('open');
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useVault(): VaultApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useVault outside VaultProvider');
  return v;
}
