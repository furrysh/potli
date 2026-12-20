/**
 * The only place Potli writes to the phone: one IndexedDB database per family Potli, holding
 * locked (encrypted) data and public keys. Nothing readable is ever stored
 * here (review F13), beyond the person's first name and, only on a phone that
 * holds two families or more, each family's name for the switch.
 */
export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  keys(prefix: string): Promise<string[]>;
  /** Erases everything Potli keeps on this device. */
  destroy(): Promise<void>;
}

export class MemoryKV implements KV {
  private m = new Map<string, unknown>();
  async get<T>(k: string) {
    const v = this.m.get(k);
    return v === undefined ? undefined : (structuredClone(v) as T);
  }
  async set(k: string, v: unknown) {
    this.m.set(k, structuredClone(v));
  }
  async del(k: string) {
    this.m.delete(k);
  }
  async keys(prefix: string) {
    return [...this.m.keys()].filter(k => k.startsWith(prefix));
  }
  async destroy() {
    this.m.clear();
  }
}

/** The first family's database. Each further family Potli on this phone has its own (src/vault/families.ts). */
export const FIRST_DB = 'potli';
const STORE = 'kv';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export class IndexedKV implements KV {
  private db: IDBDatabase;
  /** Which family's database this is. */
  readonly name: string;
  private constructor(db: IDBDatabase, name: string) {
    this.db = db;
    this.name = name;
  }

  static async open(name: string = FIRST_DB): Promise<IndexedKV> {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    const db = await req(r);
    // Potli erased in another window (a browser tab beside the installed app): let go at once,
    // so the erase is not held up, and start again from what is left.
    db.onversionchange = () => {
      db.close();
      if (typeof location !== 'undefined') location.reload();
    };
    // Ask the browser not to clear Potli's storage when space runs low.
    void navigator.storage?.persist?.().catch(() => undefined);
    return new IndexedKV(db, name);
  }

  /**
   * Reads a few plain values from a family's database without keeping it open
   * (another family on this phone: its name, its Drive files). Never makes one:
   * a database that is not there reads as empty.
   */
  static async peek(name: string, keys: string[]): Promise<unknown[]> {
    const none = keys.map(() => undefined);
    const r = indexedDB.open(name);
    // A family not made yet stays not made: the open is called off before the database
    // exists. It used to make the database and then delete it, and when Potli was opening
    // that same family for the first time, the delete reloaded Potli again and again on
    // any computer or phone that had never had it (Google Safe Browsing flag, 20 Dec).
    r.onupgradeneeded = () => r.transaction?.abort();
    let db: IDBDatabase;
    try {
      db = await req(r);
    } catch {
      return none;
    }
    try {
      if (!db.objectStoreNames.contains(STORE)) return none;
      const store = db.transaction(STORE, 'readonly').objectStore(STORE);
      return await Promise.all(keys.map(k => req(store.get(k))));
    } finally {
      db.close();
    }
  }

  private store(mode: IDBTransactionMode) {
    return this.db.transaction(STORE, mode).objectStore(STORE);
  }
  async get<T>(k: string) {
    return (await req(this.store('readonly').get(k))) as T | undefined;
  }
  async set(k: string, v: unknown) {
    await req(this.store('readwrite').put(v, k));
  }
  async del(k: string) {
    await req(this.store('readwrite').delete(k));
  }
  async keys(prefix: string) {
    const all = (await req(this.store('readonly').getAllKeys())) as string[];
    return all.filter(k => typeof k === 'string' && k.startsWith(prefix));
  }
  async destroy() {
    // Empty it first: if another window holds the database open, the delete waits, but nothing is left in it.
    try {
      await req(this.store('readwrite').clear());
    } catch {
      /* already closed (erased once before) */
    }
    this.db.close();
    await new Promise<void>(done => {
      const d = indexedDB.deleteDatabase(this.name);
      d.onsuccess = d.onerror = () => done();
      d.onblocked = () => setTimeout(done, 1500);
    });
  }
}
