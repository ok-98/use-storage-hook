# use-storage-hook

## 1.4.0

### Minor Changes

- 47fb663: Add cookie and in-memory storage:

  - `useCookieStorage(key, initialValue?, options?)` stores a value as a JSON cookie (`path`, `domain`, `maxAge`, `sameSite`, `secure`). Inside `CookieStorageProvider cookies={cookieHeader}`, server rendering and hydration use the request's cookie instead of `initialValue`, so there is no flash after hydration.
  - `useMemoryStorage(key, initialValue?)` shares a value between components without persisting it.
  - `CookieStorage` and `MemoryStorage` classes are exported for use with `useCustomStorage`.
  - The bundles now start with `"use client"`, so React Server Components apps (e.g. Next.js App Router) can render `CookieStorageProvider` from a server component.

### Patch Changes

- b22c835: Fix value edge cases and blocked storage:

  - `setValue(undefined)` now removes the key. Before, it saved the string `"undefined"`, which then failed to parse and logged a warning on every mount.
  - A stored `null` is now returned as `null` (also to functional updates) instead of being replaced by `initialValue`.
  - Importing the library no longer throws when the browser blocks `localStorage`/`sessionStorage` (sandboxed iframes, cookies disabled). The hooks log a warning, return `initialValue` and skip persisting.
  - `removeValue` without usable storage now warns `storage unavailable` instead of claiming the environment is not a client.

## 1.3.0

### Minor Changes

- f0dbdd1: Sync across tabs and fix IndexedDB persistence edge cases:

  - `useLocalStorage` now updates when another tab changes the same key (via the browser `storage` event).
  - `useIndexedDBStorage` now updates when another tab changes the same key: `IndexedDBStorage` broadcasts each committed write on a `BroadcastChannel`, and other tabs re-read the key. A tab's own newer pending write is never overwritten by an older remote one.
  - `IndexedDBStorage` gains `subscribe(key, listener)`; hooks re-render even when the storage is changed outside React. Custom storages can implement `subscribe` too.
  - Using a new store name in an existing database (e.g. `useIndexedDBStorage(key, value, "AppStorage", "settings")`) now creates the store instead of silently keeping data in memory only.
  - `IndexedDBStorage.setItem` stores a `structuredClone` of the value: values IndexedDB cannot store (functions, DOM nodes) are rejected immediately instead of appearing saved until reload, and mutating an object after saving it no longer changes what is persisted.

### Patch Changes

- 5ef6b63: Fix IndexedDB and core storage bugs:

  - Suspense hooks no longer hang streaming SSR (`renderToPipeableStream`, Next.js App Router, Remix). On the server they now throw an Error instead of a never-resolving promise, so the fallback is streamed immediately and the client renders the real content. React reports this expected error to the server's `onError` and the client's `onRecoverableError`.
  - `useSuspenseIndexedDBStorage` no longer suspends forever on the client; IndexedDB storage instances are now shared per `dbName`/`storeName`.
  - `useSuspenseCustomStorage` now suspends on the client while a custom storage is loading, if it exposes `isReady` and a `ready` promise (like `IndexedDBStorage`).
  - `useIndexedDBStorage` now re-renders with the persisted value once IndexedDB has loaded, and hooks on the same key see each other's writes.
  - `useIndexedDBStorage`'s type now exposes the `dbName` and `storeName` parameters (new exported type `UseIndexedDBStorageFn`).
  - Importing the library no longer opens an IndexedDB database (fixes import crashes in environments without IndexedDB, such as jsdom).
  - Consecutive functional updates (`setValue(v => v + 1)` twice) now both apply.
  - A stored value that isn't valid JSON falls back to `initialValue` instead of throwing during render.
  - If IndexedDB is unavailable, `IndexedDBStorage` logs the error and keeps working in memory instead of hanging.
  - Update the `only-utils` dependency to v3. Type declarations now ship as one `.d.ts` file per module (entry still `dist/index.d.ts`); the public `StorageValue` type is now written as `Storage` (same meaning).

## 1.2.0

### Minor Changes

- 471e838: Add Suspense-compatible variants of all storage hooks: `useSuspenseLocalStorage`, `useSuspenseSessionStorage`, `useSuspenseIndexedDBStorage`, and `useSuspenseCustomStorage`.

  These hooks integrate with React `<Suspense>` boundaries using the React 18 throw-promise pattern:

  - `useSuspenseLocalStorage` / `useSuspenseSessionStorage` — suspend on the server (SSR), so the Suspense fallback renders server-side and the real value renders on the client. `initialValue` is required; the returned value is always `T`, never `T | undefined`.
  - `useSuspenseIndexedDBStorage` — additionally suspends until the IndexedDB in-memory cache is fully populated, covering the async initialization gap before the first synchronous read is possible.
  - `useSuspenseCustomStorage` — SSR-gate for any custom `Storage`-compatible backend.

  Also exports two new types: `UseSuspenseStorageFn` and `UseSuspenseCustomStorageFn`.

## 1.1.0

### Minor Changes

- 80fa599: added js docs
