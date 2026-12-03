import { Dispatch, SetStateAction } from "react";
import { isSSR } from "./util";

/** Reading `window.localStorage` throws (SecurityError) in sandboxed iframes or with cookies blocked. */
const getStorage = (name: "localStorage" | "sessionStorage"): Storage | "ssr" => {
  if (isSSR()) return "ssr";
  try {
    return window[name];
  } catch (error) {
    console.warn(`use-storage-hook: ${name} is unavailable; values will not be persisted`, {
      error,
    });
    return "ssr";
  }
};

export const baseStorages = {
  localStorage: getStorage("localStorage"),
  sessionStorage: getStorage("sessionStorage"),
} as const satisfies Record<CustomStorageName, Storage | "ssr">;

export type BaseStorages = typeof baseStorages;
export type BaseStorageKey = keyof BaseStorages;
export type BaseStorageValue = BaseStorages[BaseStorageKey];

export type CustomStorageName = `${string}Storage`;

export type StorageKey = BaseStorageKey | CustomStorageName;
export type StorageValue = Storage | "ssr";

export type StorageParser<T> = {
  parse: (value: string) => T;
  stringify: (value: T | undefined) => string;
};

type UseStorageFnNullable = <T>(
  key: string,
  initialValue?: undefined,
) => [T | undefined, Dispatch<SetStateAction<T>>, () => void];

type UseStorageFnNonNullable = <T>(
  key: string,
  initialValue: T,
) => [T, Dispatch<SetStateAction<T>>, () => void];

export type UseStorageFn = UseStorageFnNullable & UseStorageFnNonNullable;

export type UseSuspenseStorageFn = <T>(
  key: string,
  initialValue: T,
) => [T, Dispatch<SetStateAction<T>>, () => void];

type UseSuspenseCustomStorageFnBase = <T>(
  storageName: StorageKey,
  storage: Storage,
  key: string,
  initialValue: T,
  parser?: StorageParser<T>,
) => [T, Dispatch<SetStateAction<T>>, () => void];

export type UseSuspenseCustomStorageFn = UseSuspenseCustomStorageFnBase;
