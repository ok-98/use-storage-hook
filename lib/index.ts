export { useLocalStorage } from "./use-local-storage";
export { useSessionStorage } from "./use-session-storage";
export { useCustomStorage } from "./use-custom-storage";
export { useIndexedDBStorage } from "./use-indexed-db-storage";
export { useMemoryStorage } from "./use-memory-storage";
export { useCookieStorage, CookieStorageProvider } from "./use-cookie-storage";
export { useSuspenseLocalStorage } from "./use-suspense-local-storage";
export { useSuspenseSessionStorage } from "./use-suspense-session-storage";
export { useSuspenseIndexedDBStorage } from "./use-suspense-indexed-db-storage";
export { useSuspenseCustomStorage } from "./use-suspense-custom-storage";
export { IndexedDBStorage, createIndexedDBStorage } from "./indexed-db";
export { MemoryStorage } from "./memory-storage";
export { CookieStorage } from "./cookie-storage";
export type { CookieOptions } from "./cookie-storage";
export type { UseCookieStorageFn } from "./use-cookie-storage";
export type { UseCustomStorageFn } from "./use-custom-storage";
export type { UseIndexedDBStorageFn } from "./use-indexed-db-storage";
export type {
  UseStorageFn,
  UseSuspenseStorageFn,
  UseSuspenseCustomStorageFn,
  CustomStorageName,
  StorageKey,
} from "./types";
/** Any `Storage`-compatible backend (localStorage, sessionStorage, IndexedDBStorage, custom). */
export type StorageValue = Storage;
