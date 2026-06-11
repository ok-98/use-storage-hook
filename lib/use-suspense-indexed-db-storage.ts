import { Dispatch, SetStateAction, useMemo } from "react";
import { useStorage } from "./use-storage";
import { createIndexedDBStorage } from "./indexed-db";
import { throwIfServer } from "./suspense-utils";

/**
 * Suspense-compatible React hook for persisting state in IndexedDB.
 *
 * Suspends in two situations:
 * 1. **SSR** — throws a never-resolving promise on the server so the nearest
 *    `<Suspense>` boundary renders its fallback server-side.
 * 2. **DB init** — throws `storage.ready` (a `Promise<void>`) until the
 *    `IndexedDBStorage` in-memory cache is fully populated from the database.
 *    This covers the async initialization gap before the first synchronous
 *    read is reliable.
 *
 * Once both gates are cleared, the hook behaves identically to
 * `useIndexedDBStorage` but with `initialValue` required and `value` typed
 * as `T` (never `undefined`).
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
  storeName?: string
): [T, Dispatch<SetStateAction<T>>, () => void] => {
  throwIfServer();

  const storage = useMemo(
    () => createIndexedDBStorage(dbName, storeName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dbName, storeName]
  );

  const parser = useMemo(
    () => ({
      parse: (value: string) => value as unknown as T,
      stringify: (value: T | undefined) => value as unknown as string,
    }),
    []
  );

  const result = useStorage<T>("indexedDBStorage", storage, key, initialValue, parser);

  if (!storage.isReady) {
    throw storage.ready;
  }

  return [result[0] as T, result[1] as Dispatch<SetStateAction<T>>, result[2]];
};
