# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

`use-storage-hook` — published npm library of React hooks (`react >=18` peer dep) that persist state in `localStorage`, `sessionStorage`, IndexedDB, or any `Storage`-compatible backend. Package manager: **pnpm**. Node >= 20.

## Commands

- `pnpm storybook` — Storybook dev server on :6006 (demo stories in `src/*.stories.tsx`, importing hooks straight from `../lib`); `pnpm build-storybook` builds it to `storybook-static/`
- `pnpm build` — `tsc` type-check (`noEmit`), then Vite library build into `dist/` (ES + UMD bundles, one `.d.ts` per module via `vite-plugin-dts`)

TypeScript 7 has no JS compiler API: `tsc` uses TS 7, while `vite-plugin-dts` loads `@typescript/typescript6` (keep that dev dep). Type bundling (`bundleTypes`/api-extractor) fails under this setup, so declarations ship unbundled.

- `pnpm test` — Vitest (`test/hooks.test.ts`: jsdom + `fake-indexeddb`; `test/ssr.test.ts`: node env, streaming SSR; `test/indexed-db.test.ts`: store upgrade, cloning, cross-tab via two instances; `test/stories.test.tsx`: every story). Single test: `pnpm vitest run -t "<name>"`
- `pnpm lint` / `pnpm lint:fix` — oxlint (`.oxlintrc.json`: typescript + react plugins incl. rules-of-hooks/exhaustive-deps; warnings fail `lint`)
- `pnpm format` / `pnpm format:check` — oxfmt (defaults, no config)
- `pnpm cs` — add a changeset (`pnpm cs:version` applies them: version bump + CHANGELOG; `pnpm release` is the manual build + publish fallback)

Release flow (same as only-utils, see `PUBLISHING.md`): `.github/workflows/release.yml` runs checks on every push/PR and keeps a "Version Packages" PR from pending changesets; merging it pushes a `v<version>` tag; publishing a GitHub release from that tag publishes to npm via trusted publishing (OIDC, no token; prereleases → dist-tag `next`). Don't rename `release.yml`: the npm trusted publisher is bound to it. Every user-facing change needs a changeset.

## Architecture

Only `lib/` ships; `src/` holds the Storybook demo stories (`.storybook/main.ts` filters the dts plugin out of the shared `vite.config.ts`). `test/stories.test.tsx` renders every story via `composeStories`, so a broken story fails `pnpm test`. Public API is whatever `lib/index.ts` exports.

**One core, many wrappers.** `lib/use-storage.ts` (`useStorage`) holds all logic; every public hook is a thin wrapper that picks the storage + name and casts to an overloaded function type from `lib/types.ts`:

- `useLocalStorage` / `useSessionStorage` → `baseStorages` in `types.ts`
- `useCustomStorage` → caller-supplied `Storage` + optional `StorageParser`
- `useIndexedDBStorage` → `createIndexedDBStorage(dbName, storeName)` with an identity parser (values stored raw, not JSON)
- `useMemoryStorage` → one module-level `MemoryStorage` (`"ssr"` on the server: module state there is shared across requests)
- `useCookieStorage` → `CookieStorage` (`lib/cookie-storage.ts`, `document.cookie`, URI-encoded JSON). `CookieStorageProvider` puts the request's `Cookie` header in context; the hook passes it to `useStorage` as `serverStorage`, which replaces `initialValue` as the server snapshot (server render and hydration). The bundle gets a `"use client"` banner (`vite.config.ts`) so RSC apps can render the provider.
- `useSuspense*` variants → same core, require `initialValue` (return type never `undefined`), plus `suspense-utils.ts`:
  - `throwIfServer()` throws an **Error** on the server so React streams the fallback and client-renders the boundary. Never throw a promise there: streaming SSR would wait on it forever (covered by `test/ssr.test.ts`).
  - `suspendUntilReady(storage)` throws `storage.ready` on the client while a storage is loading (duck-typed: `isReady === false` + thenable `ready`). Used by the IndexedDB and custom Suspense hooks. Only works because the storage instance is shared at module level — state created in a suspended render is discarded.

**How `useStorage` works:**

- `useSyncExternalStore` reads `storage.getItem(key)` (raw string) as the snapshot; parsing happens after in a `useMemo`.
- Change notification is a custom DOM event on `document` named `` `${storageName}-storage-${key}` ``; `setValue`/`removeValue` dispatch it so all hooks sharing name+key re-render. For a still-loading storage (`isLoading`), `subscribe` also fires once on `storage.ready`. Cross-tab: `subscribe` listens to `window` `storage` events (localStorage) and calls `storage.subscribe(key, fn)` when a storage has one (duck-typed; `IndexedDBStorage` does).
- Functional `setValue` reads the current value from storage, not render state, so consecutive updates compose. Parse failures log and fall back to `initialValue`.
- SSR: `isSSR()` makes storages the literal `"ssr"`; the server snapshot is `stringify(initialValue)`. Code must keep handling the `"ssr"` sentinel. `lib/index.ts` re-exports `StorageValue` with `"ssr"` excluded.
- Overloads: types split into Nullable (no `initialValue` → `T | undefined`) and NonNullable variants intersected together; implementations are cast `as UseStorageFn` etc. Keep this pattern when adding hooks.

**`IndexedDBStorage` (`lib/indexed-db.ts`)** implements the sync `Storage` interface over IndexedDB: an in-memory `Map` cache filled at construction (`ready` promise / `isReady` flag), reads served from cache, writes update cache then flush asynchronously. `ready` resolves even if IndexedDB fails (memory-only fallback). `createIndexedDBStorage` returns one shared instance per `dbName`/`storeName` — hooks must go through it, not `new`. IndexedDB hooks use an identity parser (structured clones, not JSON). The library must not touch IndexedDB at import time.

`IndexedDBStorage` details: `setItem` stores a `structuredClone` (throws synchronously for uncloneable values). A missing object store is created by reopening at `version + 1`; `onversionchange` closes the connection and the next use reconnects. Cross-tab: after a write commits it posts `{ key }` (or `{}` for `clear`) on a `BroadcastChannel` per db/store; receivers re-read from IndexedDB, skipping keys with their own `pending` writes so a newer local write is not clobbered.

`only-utils` (runtime dependency) provides `isDefined`.
