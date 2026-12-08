import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {canChange} from '../logic/permissions';
import type {DeviceEntry, FamilyProfile, Item, Member} from '../logic/types';
import type {ActiveDevice} from '../logic/deviceLog';
import type {Session} from '../vault/vault';
import {clearFamily, setFamily} from './family';

/**
 * The unlocked family data, decrypted in memory only. Every change is locked
 * and signed by this phone before it is written (src/vault). Locking unmounts
 * this provider, so nothing decrypted outlives it (review F13).
 */
interface Store {
  me: string;
  members: Member[];
  /** The family's name and photo, if someone has set them. */
  profile: FamilyProfile | null;
  items: Item[];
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
  saveMembers(members: Member[]): Promise<boolean>;
  saveProfile(p: FamilyProfile): Promise<boolean>;
  dismissNotice(n: string): void;
  /** Re-reads everything from this phone's locked storage (after sync). */
  reload(): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({session, children}: {session: Session; children: ReactNode}) {
  const [items, setItems] = useState<Item[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [profile, setProfile] = useState<FamilyProfile | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [isLoaded, setLoaded] = useState(false);
  const me = session.memberId;
  const note = useCallback((n: string) => setNotices(ns => (ns.includes(n) ? ns : [...ns, n])), []);

  const reload = useCallback(async () => {
    const r = await session.load();
    setFamily(me, r.members);
    setMembers(r.members);
    setProfile(r.profile);
    setItems(r.items);
    setLoaded(true);
    if (r.refused) note(`${r.refused} ${r.refused === 1 ? 'entry was' : 'entries were'} ignored because they were not signed by a family phone.`);
  }, [session, me, note]);

  useEffect(() => {
    void reload();
    return clearFamily;
  }, [reload]);

  const saveItem = useCallback(
    async (item: Item) => {
      try {
        await session.saveItem(item);
        setItems(xs => (xs.some(x => x.id === item.id) ? xs.map(x => (x.id === item.id ? item : x)) : [...xs, item]));
        return true;
      } catch (e) {
        note(e instanceof Error && /owner or caretaker/.test(e.message) ? e.message : 'Potli could not save that. Please try again.');
        return false;
      }
    },
    [session, note],
  );

  // Latest list for actions started from a toast (its Undo button keeps an older render).
  const itemsNow = useRef(items);
  itemsNow.current = items;

  const setBin = useCallback(
    (id: string, inBin: boolean) => {
      const item = itemsNow.current.find(x => x.id === id);
      // Only the owner (or a caretaker) may delete or bring back: the screens hide the button, and the vault refuses too.
      if (item && canChange(item, me)) void saveItem({...item, inBin});
    },
    [me, saveItem],
  );

  const saveMembers = useCallback(
    async (ms: Member[]) => {
      try {
        await session.saveMembers(ms);
        setFamily(me, ms);
        setMembers(ms);
        return true;
      } catch {
        note('Potli could not save the family list. Please try again.');
        return false;
      }
    },
    [session, me, note],
  );

  const saveProfile = useCallback(
    async (p: FamilyProfile) => {
      try {
        await session.saveProfile(p);
        setProfile((await session.load()).profile);
        return true;
      } catch {
        note('Potli could not save the family name and photo. Please try again.');
        return false;
      }
    },
    [session, note],
  );

  const value = useMemo<Store>(
    () => ({
      me,
      members,
      profile,
      items,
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
      dismissNotice: n => setNotices(ns => ns.filter(x => x !== n)),
      reload,
    }),
    [me, members, profile, items, session, notices, saveItem, setBin, saveMembers, saveProfile, reload],
  );
  // Render nothing until the family list is known, so names are never wrong.
  return <Ctx.Provider value={value}>{isLoaded ? children : null}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
