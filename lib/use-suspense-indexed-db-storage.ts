import { Dispatch, SetStateAction } from "react";
import { StorageParser } from "./types";
import { identityParser } from "./use-indexed-db-storage";
import { useStorage } from "./use-storage";
import { createIndexedDBStorage } from "./indexed-db";
import { suspendUntilReady, throwIfServer } from "./suspense-utils";

/**
 * Suspense-compatible React hook for persisting state in IndexedDB.
 *
 * Suspends in two situations:
 * 1. **SSR** — throws on the server so the nearest `<Suspense>` boundary
 *    renders its fallback server-side and the client renders the real content.
 *    React reports this expected error to the server's `onError` and the
 *    client's `onRecoverableError`.
 * 2. **DB init** — throws `storage.ready` (a `Promise<void>`) until the
 *    `IndexedDBStorage` in-memory cache is fully populated from the database.
 *    This covers the async initialization gap before the first synchronous
 *    read is reliable.
 *
 * Once both gates are cleared, the hook behaves identically to
 * `useIndexedDBStorage` but with `initialValue` required and `value` typed
 * as `T` (never `undefined`).
 * A stored `null` reads back as `initialValue`: `Storage.getItem` cannot tell
 * `null` apart from a missing key. Use `removeValue` to clear a value.
 *
 * @param key - The key under which the value is stored.
 * @param initialValue - Initial value used when no stored value exists. Required.
 * @param dbName - IndexedDB database name (defaults to `"AppStorage"`).
 * @param storeName - Object store name within the database (defaults to `"keyval"`).
 * @returns A tuple of `[value, setValue, removeValue]`.
 *   - `value` — current stored value (or `initialValue`). Never `undefined`.
 *   - `setValue` — setter, same signature as `React.useState`.
 *   - `removeValue` — removes the entry from storage and resets to `initialValue`.
 *
 * @example
 * // Wrap the component in a Suspense boundary:
 * // <Suspense fallback={<Spinner />}><MyComponent /></Suspense>
 * const [blob, setBlob, clearBlob] = useSuspenseIndexedDBStorage<ArrayBuffer>("avatar", new ArrayBuffer(0));
 */
export const useSuspenseIndexedDBStorage = <T>(
  key: string,
  initialValue: T,
  dbName?: string,
  storeName?: string,
): [T, Dispatch<SetStateAction<T>>, () => void] => {
  throwIfServer();

  // Shared per dbName/storeName, so the instance survives the suspended render
  // and the retry sees it ready.
  const storage = createIndexedDBStorage(dbName, storeName);
  suspendUntilReady(storage);

  const result = useStorage<T>(
    "indexedDBStorage",
    storage,
    key,
    initialValue,
    identityParser as StorageParser<T>,
  );

  return [result[0] as T, result[1] as Dispatch<SetStateAction<T>>, result[2]];
};
