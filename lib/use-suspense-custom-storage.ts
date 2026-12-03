import { Dispatch, SetStateAction } from "react";
import { StorageKey, StorageParser, StorageValue, UseSuspenseCustomStorageFn } from "./types";
import { useStorage } from "./use-storage";
import { suspendUntilReady, throwIfServer } from "./suspense-utils";

/**
 * Suspense-compatible React hook for persisting state in any custom
 * `Storage`-compatible backend.
 *
 * Throws when called on the server (SSR), so the nearest `<Suspense>`
 * boundary renders its fallback on the server and the real content on the
 * client. React reports this expected error to the server's `onError` and the
 * client's `onRecoverableError`. Because `initialValue` is
 * required, the returned `value` is always `T` — never `undefined`.
 *
 * On the client it also suspends while the storage is loading, if the storage
 * exposes `isReady: boolean` and a `ready` promise (as `IndexedDBStorage`
 * does). `ready` must resolve, not reject, once the storage can be read.
 *
 * @param storageName - Unique name for the storage (must end in `"Storage"`).
 * @param storage - A `Storage`-compatible object to read/write from.
 * @param key - The key under which the value is stored.
 * @param initialValue - Initial value used when no stored value exists. Required.
 * @param parser - Optional custom serialize/deserialize pair.
 *   Defaults to `JSON.stringify` / `JSON.parse`.
 * @returns A tuple of `[value, setValue, removeValue]`.
 *   - `value` — current stored value (or `initialValue`). Never `undefined`.
 *   - `setValue` — setter, same signature as `React.useState`.
 *   - `removeValue` — removes the entry from storage and resets to `initialValue`.
 *
 * @example
 * // Wrap the component in a Suspense boundary:
 * // <Suspense fallback={<Spinner />}><MyComponent /></Suspense>
 * const myStore = new MyCustomStorage();
 * const [val, setVal] = useSuspenseCustomStorage<string>("myStorage", myStore, "key", "default");
 */
export const useSuspenseCustomStorage: UseSuspenseCustomStorageFn = (<T>(
  storageName: StorageKey,
  storage: Exclude<StorageValue, "ssr">,
  key: string,
  initialValue: T,
  parser?: StorageParser<T>
): [T, Dispatch<SetStateAction<T>>, () => void] => {
  throwIfServer();
  suspendUntilReady(storage);
  const [value, setValue, removeValue] = useStorage<T>(
    storageName,
    storage,
    key,
    initialValue,
    parser
  );
  return [value as T, setValue as Dispatch<SetStateAction<T>>, removeValue];
}) as UseSuspenseCustomStorageFn;
