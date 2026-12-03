# use-storage-hook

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
