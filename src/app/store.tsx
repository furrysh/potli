import {canDelete} from '../logic/permissions';
import {createContext, useCallback, useContext, useMemo, useState, type ReactNode} from 'react';
import {appendEntry, verifyDeviceLog} from '../logic/deviceLog';
import type {DeviceEntry, Item} from '../logic/types';
import {initialDeviceLog, initialDevices, initialItems, ME, type Device} from '../data/fakeFamily';

/**
 * In-memory practice store. Nothing here is ever written to browser storage
 * (localStorage, IndexedDB): a reload starts fresh and locked.
 */
interface Store {
  items: Item[];
  devices: Device[];
  deviceLog: DeviceEntry[];
  notices: string[];
  familyCopy: number;
  lastSeenCopy: number;
  addItem(item: Item): void;
  moveToBin(id: string): void;
  restore(id: string): void;
  addDevice(d: Device): void;
  removeDevice(id: string): void;
  injectFakeDevice(): void;
  dismissNotice(n: string): void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({children}: {children: ReactNode}) {
  const [items, setItems] = useState(initialItems);
  const [devices, setDevices] = useState(initialDevices);
  const [deviceLog, setDeviceLog] = useState(initialDeviceLog);
  const [notices, setNotices] = useState<string[]>([]);
  const [familyCopy, setFamilyCopy] = useState(128);

  const bump = () => setFamilyCopy(c => c + 1);
  const thisDevice = devices.find(d => d.memberId === ME)?.id ?? 'iphone';

  const addItem = useCallback((item: Item) => {
    setItems(xs => [...xs, item]);
    bump();
  }, []);
  const moveToBin = useCallback((id: string) => {
    // Only the owner (or a caretaker) may delete: the screens hide the button, and this refuses too.
    setItems(xs => xs.map(x => (x.id === id && canDelete(x, ME) ? {...x, inBin: true} : x)));
    bump();
  }, []);
  const restore = useCallback((id: string) => {
    setItems(xs => xs.map(x => (x.id === id ? {...x, inBin: false} : x)));
    bump();
  }, []);
  const addDevice = useCallback(
    (d: Device) => {
      setDevices(ds => [...ds, d]);
      setDeviceLog(log =>
        appendEntry(log, {deviceId: d.id, deviceName: d.name, memberId: d.memberId, action: 'add', approvedBy: thisDevice, checkedInPerson: true, when: 'Today'}),
      );
      setNotices(ns => [...ns, `New device added: ${d.name}`]);
      bump();
    },
    [thisDevice],
  );
  const removeDevice = useCallback(
    (id: string) => {
      setDevices(ds => {
        const d = ds.find(x => x.id === id);
        if (d) {
          setDeviceLog(log =>
            appendEntry(log, {deviceId: d.id, deviceName: d.name, memberId: d.memberId, action: 'remove', approvedBy: thisDevice, checkedInPerson: false, when: 'Today'}),
          );
        }
        return ds.filter(x => x.id !== id);
      });
      bump();
    },
    [thisDevice],
  );
  const injectFakeDevice = useCallback(() => {
    // What someone with access to the shared Drive folder might try (review F4).
    setDeviceLog(log =>
      appendEntry(log, {deviceId: 'unknown-laptop', deviceName: 'Unknown laptop', memberId: 'dad', action: 'add', approvedBy: 'not-a-family-device', checkedInPerson: false, when: 'Today'}),
    );
  }, []);
  const dismissNotice = useCallback((n: string) => setNotices(ns => ns.filter(x => x !== n)), []);

  const value = useMemo(
    () => ({items, devices, deviceLog, notices, familyCopy, lastSeenCopy: familyCopy, addItem, moveToBin, restore, addDevice, removeDevice, injectFakeDevice, dismissNotice}),
    [items, devices, deviceLog, notices, familyCopy, addItem, moveToBin, restore, addDevice, removeDevice, injectFakeDevice, dismissNotice],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

export function useDeviceLogCheck() {
  return verifyDeviceLog(useStore().deviceLog);
}
