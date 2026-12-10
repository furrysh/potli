/**
 * The only place Potli writes to the phone: one IndexedDB database holding
 * locked (encrypted) data and public keys. Nothing readable is ever stored
 * here (review F13).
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

const DB = 'potli';
const STORE = 'kv';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export class IndexedKV implements KV {
  private db: IDBDatabase;
  private constructor(db: IDBDatabase) {
    this.db = db;
  }

  static async open(): Promise<IndexedKV> {
    const r = indexedDB.open(DB, 1);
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
    return new IndexedKV(db);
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
      const d = indexedDB.deleteDatabase(DB);
      d.onsuccess = d.onerror = () => done();
      d.onblocked = () => setTimeout(done, 1500);
    });
  }
}
