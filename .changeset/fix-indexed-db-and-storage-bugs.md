---
"use-storage-hook": patch
---

Fix IndexedDB and core storage bugs:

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
