import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {canChange} from '../logic/permissions';
import {hasTwin} from '../logic/duplicates';
import {binWork, shown, withBin} from '../logic/bin';
import type {DeviceEntry, FamilyProfile, Item, Member} from '../logic/types';
import type {ActiveDevice} from '../logic/deviceLog';
import type {EntryChange, RecoveryInfo, Session} from '../vault/vault';
import {clearFamily, setFamily} from './family';
import {homeOf, language, setFamilyLanguage, t} from '../i18n';

/**
 * The unlocked family data, decrypted in memory only. Every change is locked
 * and signed by this phone before it is written (src/vault). Locking unmounts
 * this provider, so nothing decrypted outlives it (review F13).
 */
interface Store {
  me: string;
  members: Member[];
  /** Everyone ever in the family, including people who left (for names on old entries). */
  allMembers: Member[];
  /** The family's name and photo, if someone has set them. */
  profile: FamilyProfile | null;
  /** The Family Recovery Sheet in use, if one was made (its public lock, never the code). */
  recovery: RecoveryInfo | null;
  items: Item[];
  /** Who last changed each entry and when (entry history), by entry id. */
  changes: Record<string, EntryChange>;
  devices: ActiveDevice[];
  deviceLog: DeviceEntry[];
  thisDeviceId: string;
  /** Index of the first phone-list entry that failed its signature check, if any (review F4). */
  logProblem: number | null;
  /** Problems the user should know about (refused entries, failed saves). */
  notices: string[];
  saveItem(item: Item): Promise<boolean>;
  addItem(item: Item): Promise<boolean>;
  moveToBin(id: string): void;
  restore(id: string): void;
  /** Saves who is in the family (people who left are kept, see Member.leftAt). */
  saveMembers(members: Member[]): Promise<boolean>;
  saveProfile(p: FamilyProfile): Promise<boolean>;
  /** Starts using a new Family Recovery Sheet, by its public lock (and its link copy's Drive file). */
  saveRecovery(publicKey: string, file?: string): Promise<boolean>;
  dismissNotice(n: string): void;
  /** Re-reads everything from this phone's locked storage (after sync). */
  reload(): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({session, children}: {session: Session; children: ReactNode}) {
  const [items, setItems] = useState<Item[]>([]);
  const [changes, setChanges] = useState<Record<string, EntryChange>>({});
  // Everyone ever in the family (names for old entries); `members` below is who is in it now.
  const [allMembers, setAllMembers] = useState<Member[]>([]);
  const members = useMemo(() => allMembers.filter(m => !m.leftAt), [allMembers]);
  const [profile, setProfile] = useState<FamilyProfile | null>(null);
  const [recovery, setRecovery] = useState<RecoveryInfo | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [isLoaded, setLoaded] = useState(false);
  const me = session.memberId;
  const note = useCallback((n: string) => setNotices(ns => (ns.includes(n) ? ns : [...ns, n])), []);

  const reload = useCallback(async () => {
    const r = await session.load();
    setFamily(me, r.members);
    setAllMembers(r.members);
    setProfile(r.profile);
    setRecovery(r.recovery);
    // Bin entries whose 30 days are up: this phone empties its own (owner or caretaker),
    // with their documents, and every phone stops showing them (logic/bin.ts).
    const now = Date.now();
    const work = binWork(r.items, me, now);
    const done = new Map<string, Item>();
    for (const item of [...work.stamp, ...work.empty]) {
      try {
        await session.saveItem(item);
        done.set(item.id, item);
        if (item.gone) for (const d of r.items.find(x => x.id === item.id)?.docs ?? []) await session.dropDoc(d.id);
      } catch {
        /* tried again the next time Potli opens */
      }
    }
    setItems(shown(r.items.map(i => done.get(i.id) ?? i), now));
    // Entries this phone just emptied from the Bin count as changed by this phone now.
    setChanges({...r.changes, ...Object.fromEntries([...done.keys()].map(id => [id, {by: me, at: new Date(now).toISOString(), isFirst: false}]))});
    setLoaded(true);
    if (r.refused) note(r.refused === 1 ? t('1 entry was ignored because it was not signed by a family phone.') : t('{n} entries were ignored because they were not signed by a family phone.', {n: r.refused}));
  }, [session, me, note]);

  useEffect(() => {
    void reload();
    return () => {
      clearFamily();
      setFamilyLanguage(null);
    };
  }, [reload]);

  const saveItem = useCallback(
    async (item: Item) => {
      try {
        await session.saveItem(item);
        setItems(xs => (xs.some(x => x.id === item.id) ? xs.map(x => (x.id === item.id ? item : x)) : [...xs, item]));
        setChanges(cs => ({...cs, [item.id]: {by: me, at: new Date().toISOString(), isFirst: !cs[item.id]}}));
        return true;
      } catch (e) {
        note(e instanceof Error && /owner or caretaker/.test(e.message) ? e.message : t('Potli could not save that. Please try again.'));
        return false;
      }
    },
    [session, note, me],
  );

  // Latest list for actions started from a toast (its Undo button keeps an older render).
  const itemsNow = useRef(items);
  itemsNow.current = items;

  const setBin = useCallback(
    (id: string, inBin: boolean) => {
      const item = itemsNow.current.find(x => x.id === id);
      // Only the owner (or a caretaker) may delete or bring back: the screens hide the button, and the vault refuses too.
      if (item && (canChange(item, me) || (inBin && hasTwin(item, itemsNow.current)))) void saveItem(withBin(item, inBin));
    },
    [me, saveItem],
  );

  const saveMembers = useCallback(
    async (given: Member[]) => {
      // People who left stay in the saved list (names for their entries) unless given back.
      const ms = [...given, ...allMembers.filter(m => m.leftAt && !given.some(g => g.id === m.id))];
      try {
        await session.saveMembers(ms);
        setFamily(me, ms);
        setAllMembers(ms);
        return true;
      } catch {
        note(t('Potli could not save the family list. Please try again.'));
        return false;
      }
    },
    [session, me, note, allMembers],
  );

  const saveProfile = useCallback(
    async (p: FamilyProfile) => {
      try {
        await session.saveProfile(p);
        setProfile((await session.load()).profile);
        return true;
      } catch {
        note(t('Potli could not save the family name and photo. Please try again.'));
        return false;
      }
    },
    [session, note],
  );

  const saveRecovery = useCallback(
    async (publicKey: string, file?: string) => {
      try {
        await session.saveRecovery(publicKey, file);
        setRecovery((await session.load()).recovery);
        return true;
      } catch {
        note(t('Potli could not save the recovery sheet. Please try again.'));
        return false;
      }
    },
    [session, note],
  );

  // The family's home language, from the family file (Kshitij, 14 Dec). Families made before
  // 0.3.9 have none: the first phone that opens in a language other than English sets it, so
  // nothing changes for anyone. A phone that has not yet received the family's name waits.
  useEffect(() => {
    if (!isLoaded) return;
    setFamilyLanguage(homeOf(profile));
    if (profile && !profile.language && language() !== 'en') void saveProfile({...profile, language: language()});
  }, [isLoaded, profile, saveProfile]);

  const value = useMemo<Store>(
    () => ({
      me,
      members,
      allMembers,
      profile,
      recovery,
      items,
      changes,
      devices: [...session.devices.values()],
      deviceLog: session.deviceLog,
      thisDeviceId: session.identity.deviceId,
      logProblem: session.logProblem,
      notices,
      saveItem,
      addItem: saveItem,
      moveToBin: id => setBin(id, true),
      restore: id => setBin(id, false),
      saveMembers,
      saveProfile,
      saveRecovery,
      dismissNotice: n => setNotices(ns => ns.filter(x => x !== n)),
      reload,
    }),
    [me, members, allMembers, profile, recovery, items, changes, session, notices, saveItem, setBin, saveMembers, saveProfile, saveRecovery, reload],
  );
  // Render nothing until the family list is known, so names are never wrong.
  return <Ctx.Provider value={value}>{isLoaded ? children : null}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
