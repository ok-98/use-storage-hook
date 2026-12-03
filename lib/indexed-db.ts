/**
 * `Storage`-compatible class backed by IndexedDB.
 *
 * All reads are served from an in-memory cache populated at construction time,
 * so `getItem` / `key` / `length` are synchronous. Writes (`setItem`,
 * `removeItem`, `clear`) update the cache immediately and flush to IndexedDB
 * asynchronously. `setItem` stores a `structuredClone` of the value, so it
 * throws right away for values IndexedDB cannot store (functions, DOM nodes)
 * and later mutations of the original object are not persisted.
 *
 * Instances for the same database/store in other tabs stay in sync through a
 * `BroadcastChannel`: after a write commits, other tabs re-read that key.
 * Missing object stores are created by upgrading the database version.
 *
 * If IndexedDB is unavailable or fails to open, the error is logged, `ready`
 * still resolves, and the instance keeps working as an in-memory store.
 *
 * @example
 * const store = new IndexedDBStorage("MyApp", "settings");
 * store.setItem("theme", "dark");
 * store.getItem("theme"); // "dark"
 */
export class IndexedDBStorage implements Storage {
  private dbName: string;
  private storeName: string;
  private dbPromise: Promise<IDBDatabase> | null = null;
  private cache: Map<string, string> = new Map();
  /** Local writes not yet committed, per key; remote updates must not overwrite them. */
  private pending = new Map<string, number>();
  private listeners = new Map<string, Set<() => void>>();
  private channel: BroadcastChannel | null = null;
  private _isReady = false;
  readonly ready: Promise<void>;

  constructor(dbName: string = "AppStorage", storeName: string = "keyval") {
    this.dbName = dbName;
    this.storeName = storeName;
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(`use-storage-hook:${dbName}/${storeName}`);
      this.channel.onmessage = (event: MessageEvent<{ key?: string }>) =>
        this.refresh(event.data.key);
    }
    this.ready = this.openDB()
      .then((db) => this.populateCache(db))
      .catch((error) => {
        console.error(
          `IndexedDBStorage "${dbName}/${storeName}" unavailable, using in-memory cache only`,
          { error },
        );
      })
      .finally(() => {
        this._isReady = true;
      });
  }

  get isReady(): boolean {
    return this._isReady;
  }

  /**
   * Calls `listener` whenever `key` changes, from this tab or another one.
   * @returns A function that removes the listener.
   */
  subscribe(key: string, listener: () => void): () => void {
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener);
    return () => set.delete(listener);
  }

  private notify(key?: string): void {
    const sets = key === undefined ? [...this.listeners.values()] : [this.listeners.get(key)];
    sets.forEach((set) => set?.forEach((listener) => listener()));
  }

  private openDB(): Promise<IDBDatabase> {
    this.dbPromise ??= this.connect();
    return this.dbPromise;
  }

  /** Opens the database, upgrading its version if this object store is missing. */
  private async connect(version?: number): Promise<IDBDatabase> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(this.dbName, version);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(this.storeName)) {
          request.result.createObjectStore(this.storeName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!db.objectStoreNames.contains(this.storeName)) {
      db.close();
      return this.connect(db.version + 1);
    }
    // Let other connections (tabs, other stores) upgrade; reconnect on next use.
    db.onversionchange = () => {
      db.close();
      this.dbPromise = null;
    };
    return db;
  }

  private populateCache(db: IDBDatabase): Promise<void> {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(this.storeName, "readonly");
      const store = transaction.objectStore(this.storeName);
      const request = store.openCursor();

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        if (cursor) {
          const key = cursor.key as string;
          // Don't clobber values written before the cache finished loading.
          // ponytail: a key removed before load finishes reappears; track tombstones if that matters.
          if (!this.cache.has(key)) {
            this.cache.set(key, cursor.value);
          }
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /** Re-reads one key (or everything, after a remote `clear`) written by another tab. */
  private async refresh(key?: string): Promise<void> {
    try {
      const db = await this.openDB();
      const store = db.transaction(this.storeName, "readonly").objectStore(this.storeName);
      if (key === undefined) {
        const [keys, values] = await Promise.all([
          request(store.getAllKeys()),
          request(store.getAll()),
        ]);
        for (const k of [...this.cache.keys()]) if (!this.pending.get(k)) this.cache.delete(k);
        keys.forEach((k, i) => {
          if (!this.pending.get(k as string)) this.cache.set(k as string, values[i]);
        });
        this.notify();
        return;
      }
      const value = await request(store.get(key));
      if (this.pending.get(key)) return; // our own newer write wins
      if (value === undefined) this.cache.delete(key);
      else this.cache.set(key, value);
      this.notify(key);
    } catch (error) {
      console.error("IndexedDBStorage refresh failed", { error });
    }
  }

  private write(keys: string[], op: (store: IDBObjectStore) => void, message: { key?: string }) {
    keys.forEach((k) => this.pending.set(k, (this.pending.get(k) ?? 0) + 1));
    const done = () =>
      keys.forEach((k) => {
        const n = (this.pending.get(k) ?? 1) - 1;
        if (n > 0) this.pending.set(k, n);
        else this.pending.delete(k);
      });
    const run = (db: IDBDatabase) =>
      new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(this.storeName, "readwrite");
        op(transaction.objectStore(this.storeName));
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    this.openDB()
      // The connection may have just closed for another tab's upgrade: reconnect once.
      .then((db) =>
        run(db).catch((error) => {
          if (error?.name !== "InvalidStateError") throw error;
          return this.openDB().then(run);
        }),
      )
      .then(() => this.channel?.postMessage(message))
      .catch((error) => console.error("IndexedDBStorage write failed", { error }))
      .finally(done);
  }

  get length(): number {
    return this.cache.size;
  }

  clear(): void {
    const keys = [...this.cache.keys()];
    this.cache.clear();
    this.write(keys, (store) => store.clear(), {});
    this.notify();
  }

  getItem(key: string): string | null {
    return this.cache.get(key) ?? null;
  }

  key(index: number): string | null {
    const keys = Array.from(this.cache.keys());
    return keys[index] ?? null;
  }

  removeItem(key: string): void {
    this.cache.delete(key);
    this.write([key], (store) => store.delete(key), { key });
    this.notify(key);
  }

  setItem(key: string, value: string): void {
    // Snapshot now: throws for values IndexedDB can't store, and later
    // mutations of `value` don't leak into what gets persisted.
    const copy = structuredClone(value);
    this.cache.set(key, copy);
    this.write([key], (store) => store.put(copy, key), { key });
    this.notify(key);
  }
}

const request = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const instances = new Map<string, IndexedDBStorage>();

/**
 * Returns the shared `IndexedDBStorage` for a database/store pair, creating it
 * on first use. Every hook using the same pair shares one in-memory cache, so
 * writes are visible to all of them and the database is loaded only once.
 *
 * @param dbName - IndexedDB database name (defaults to `"AppStorage"`).
 * @param storeName - Object store name within the database (defaults to `"keyval"`).
 * @returns The shared `IndexedDBStorage` instance.
 */
export const createIndexedDBStorage = (
  dbName: string = "AppStorage",
  storeName: string = "keyval",
): IndexedDBStorage => {
  const id = `${dbName}/${storeName}`;
  let storage = instances.get(id);
  if (!storage) {
    storage = new IndexedDBStorage(dbName, storeName);
    instances.set(id, storage);
  }
  return storage;
};
