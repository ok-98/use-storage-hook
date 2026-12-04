import { UseStorageFn } from "./types";
import { useStorage } from "./use-storage";
import { MemoryStorage } from "./memory-storage";
import { isSSR } from "./util";

// One store per page. Never on the server: module state there is shared by every request.
const memoryStorage = isSSR() ? "ssr" : new MemoryStorage();

/**
 * React hook for state kept in memory and shared by every component that uses
 * the same key. Like `useLocalStorage`, but nothing is persisted: values reset
 * on reload and are not shared between tabs. On the server it returns
 * `initialValue`.
 *
 * @param key - The key under which the value is stored.
 * @param initialValue - Optional initial value used when no stored value exists.
 * @returns A tuple of `[value, setValue, removeValue]`.
 *   - `value` — current stored value (or `initialValue` / `undefined`).
 *   - `setValue` — setter, same signature as `React.useState`.
 *   - `removeValue` — removes the entry and resets to `initialValue` / `undefined`.
 *
 * @example
 * const [filter, setFilter] = useMemoryStorage("search-filter", "");
 */
export const useMemoryStorage: UseStorageFn = (<T>(key: string, initialValue?: T) => {
  return useStorage<T>("memoryStorage", memoryStorage, key, initialValue);
}) as UseStorageFn;
