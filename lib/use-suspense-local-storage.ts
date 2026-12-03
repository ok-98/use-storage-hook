import { Dispatch, SetStateAction } from "react";
import { UseSuspenseStorageFn } from "./types";
import { useLocalStorage } from "./use-local-storage";
import { throwIfServer } from "./suspense-utils";

/**
 * Suspense-compatible React hook for persisting state in `localStorage`.
 *
 * Throws when called on the server (SSR), so the nearest `<Suspense>`
 * boundary renders its fallback on the server and the real content on the
 * client. React reports this expected error to the server's `onError` and the
 * client's `onRecoverableError`. Because `initialValue` is
 * required, the returned `value` is always `T` — never `undefined`.
 *
 * @param key - The key under which the value is stored.
 * @param initialValue - Initial value used when no stored value exists. Required.
 * @returns A tuple of `[value, setValue, removeValue]`.
 *   - `value` — current stored value (or `initialValue`). Never `undefined`.
 *   - `setValue` — setter, same signature as `React.useState`.
 *   - `removeValue` — removes the entry from storage and resets to `initialValue`.
 *
 * @example
 * // Wrap the component in a Suspense boundary:
 * // <Suspense fallback={<Spinner />}><MyComponent /></Suspense>
 * const [token, setToken, removeToken] = useSuspenseLocalStorage<string>("auth-token", "");
 */
export const useSuspenseLocalStorage: UseSuspenseStorageFn = (<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>, () => void] => {
  throwIfServer();
  const [value, setValue, removeValue] = useLocalStorage<T>(key, initialValue);
  return [value as T, setValue, removeValue];
}) as UseSuspenseStorageFn;
