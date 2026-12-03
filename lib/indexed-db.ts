/**
 * `Storage`-compatible class backed by IndexedDB.
 *
 * All reads are served from an in-memory cache populated at construction time,
 * so `getItem` / `key` / `length` are synchronous. Writes (`setItem`,
 * `removeItem`, `clear`) update the cache immediately and flush to IndexedDB
 * asynchronously.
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
  private _isReady = false;
  readonly ready: Promise<void>;

  constructor(dbName: string = "AppStorage", storeName: string = "keyval") {
    this.dbName = dbName;
    this.storeName = storeName;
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

  private openDB(): Promise<IDBDatabase> {
    this.dbPromise ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
    });
    return this.dbPromise;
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

  private write(op: (store: IDBObjectStore) => void): void {
    this.openDB()
      .then((db) => op(db.transaction(this.storeName, "readwrite").objectStore(this.storeName)))
      .catch((error) => console.error("IndexedDBStorage write failed", { error }));
  }

  get length(): number {
    return this.cache.size;
  }

  clear(): void {
    this.cache.clear();
    this.write((store) => store.clear());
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
    this.write((store) => store.delete(key));
  }

  setItem(key: string, value: string): void {
    this.cache.set(key, value);
    this.write((store) => store.put(value, key));
  }
}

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
