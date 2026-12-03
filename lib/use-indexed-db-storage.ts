import { Dispatch, SetStateAction } from "react";
import { StorageParser } from "./types";
import { useStorage } from "./use-storage";
import { createIndexedDBStorage } from "./indexed-db";
import { isSSR } from "./util";

/** IndexedDB stores structured-cloneable values as-is, so no JSON round-trip. */
export const identityParser: StorageParser<unknown> = {
  parse: (value) => value,
  stringify: (value) => value as string,
};

/**
 * (Experimental) React hook for persisting state in IndexedDB.
 *
 * Backed by `IndexedDBStorage`, which mirrors the `Storage` interface so it
 * works synchronously via an in-memory cache and flushes writes to IndexedDB
 * asynchronously. Values survive across sessions and are not subject to the
 * ~5 MB size limit of `localStorage`.
 * A stored `null` reads back as `initialValue`: `Storage.getItem` cannot tell
 * `null` apart from a missing key. Use `removeValue` to clear a value.
 *
 * @param key - The key under which the value is stored.
 * @param initialValue - Optional initial value used when no stored value exists.
 * @param dbName - IndexedDB database name (defaults to `"AppStorage"`).
 * @param storeName - Object store name within the database (defaults to `"keyval"`).
 * @returns A tuple of `[value, setValue, removeValue]`.
 *   - `value` — current stored value (or `initialValue` / `undefined`).
 *   - `setValue` — setter, same signature as `React.useState`.
 *   - `removeValue` — removes the entry from storage and resets to `undefined`.
 *
 * @example
 * const [blob, setBlob, clearBlob] = useIndexedDBStorage<ArrayBuffer>("avatar");
 */
export const useIndexedDBStorage = (<T>(
  key: string,
  initialValue?: T,
  dbName?: string,
  storeName?: string,
) => {
  const storage = isSSR() ? "ssr" : createIndexedDBStorage(dbName, storeName);
  return useStorage<T>(
    "indexedDBStorage",
    storage,
    key,
    initialValue,
    identityParser as StorageParser<T>,
  );
}) as UseIndexedDBStorageFn;

export type UseIndexedDBStorageFn = (<T>(
  key: string,
  initialValue?: undefined,
  dbName?: string,
  storeName?: string,
) => [T | undefined, Dispatch<SetStateAction<T>>, () => void]) &
  (<T>(
    key: string,
    initialValue: T,
    dbName?: string,
    storeName?: string,
  ) => [T, Dispatch<SetStateAction<T>>, () => void]);
