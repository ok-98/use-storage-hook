# use-storage-hook

React hooks that keep state in `localStorage`, `sessionStorage`, IndexedDB, cookies, memory, or any `Storage`-compatible backend. Same API as `useState`, with TypeScript types and SSR support.

## Features

- 🪝 **`useState`-like**: `[value, setValue, removeValue]`, with functional updates
- 🗄️ **Many backends**: localStorage, sessionStorage, IndexedDB, cookies, memory, or your own
- 🔄 **Synchronized**: every hook using the same storage and key updates together, also across tabs where the storage allows it
- ⚡ **SSR-ready**: safe on the server; cookies can even be rendered on the server
- ⏳ **Suspense variants**: wait for async storage (IndexedDB) instead of flashing the initial value
- 🎯 **Type-safe**: with an `initialValue` the value is never `undefined`
- 🚀 **Lightweight**: one tiny runtime dependency (`only-utils`)

## Installation

```bash
npm install use-storage-hook
# or
yarn add use-storage-hook
# or
pnpm add use-storage-hook
```

Requires React 18 or newer.

## Which hook?

| Hook                  | Stored in            | Survives reload | Shared across tabs | Notes                                      |
| --------------------- | -------------------- | --------------- | ------------------ | ------------------------------------------ |
| `useLocalStorage`     | `localStorage`       | ✅              | ✅                 | Strings up to ~5 MB, JSON-encoded          |
| `useSessionStorage`   | `sessionStorage`     | ✅ (same tab)   | —                  | Cleared when the tab closes                |
| `useIndexedDBStorage` | IndexedDB            | ✅              | ✅                 | Large data, `Blob`s, `Date`s, `Map`s, etc. |
| `useCookieStorage`    | Cookies              | ✅              | on next update     | Readable on the server; keep under ~4 KB   |
| `useMemoryStorage`    | Memory               | —               | —                  | Shared state without persistence           |
| `useCustomStorage`    | Any `Storage` object | depends         | depends            | Bring your own backend and parser          |

## Usage

### useLocalStorage

```tsx
import { useLocalStorage } from "use-storage-hook";

function MyComponent() {
  const [name, setName, removeName] = useLocalStorage("name", "John Doe");

  return (
    <div>
      <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
      <button onClick={removeName}>Clear</button>
    </div>
  );
}
```

### useSessionStorage

```tsx
import { useSessionStorage } from "use-storage-hook";

function MyComponent() {
  const [count, setCount, removeCount] = useSessionStorage("count", 0);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount((c) => c + 1)}>Increment</button>
      <button onClick={removeCount}>Reset</button>
    </div>
  );
}
```

### useIndexedDBStorage

Stores values as-is (structured clones, not JSON), so `Blob`s, `Date`s, `Map`s and typed arrays work, and there is no ~5 MB limit. Reads are synchronous from an in-memory cache; writes go to IndexedDB in the background.

```tsx
import { useIndexedDBStorage } from "use-storage-hook";

const [notes, setNotes] = useIndexedDBStorage<string[]>("notes", []);
// Optional database and store names (default "AppStorage" / "keyval"):
const [avatar, setAvatar] = useIndexedDBStorage<Blob>("avatar", undefined, "MyApp", "files");
```

The database loads asynchronously, so the first render shows `initialValue` and the stored value follows a moment later. Use `useSuspenseIndexedDBStorage` to wait for it instead. If IndexedDB is unavailable, values are kept in memory and an error is logged.

### useCookieStorage

Stores the value as a JSON cookie, so the server can read it too. Wrap the app in `CookieStorageProvider` with the request's `Cookie` header to server-render the stored value instead of `initialValue` (no flash after hydration). Pass the same string on the client so hydration matches.

```tsx
import { CookieStorageProvider, useCookieStorage } from "use-storage-hook";

// Root, rendered on the server and the client:
<CookieStorageProvider cookies={cookieHeader}>
  <App />
</CookieStorageProvider>;

function ThemeToggle() {
  const [theme, setTheme] = useCookieStorage("theme", "light", { maxAge: 60 * 60 * 24 * 365 });
  return <button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme}</button>;
}
```

Options: `path` (default `"/"`), `domain`, `maxAge` in seconds (default: session cookie), `sameSite` (default `"lax"`), `secure`. Keep values small: browsers cap a cookie at about 4 KB and send it with every request.

The package is marked `"use client"`, so in the Next.js App Router you can render `CookieStorageProvider` directly in a server layout, e.g. with `cookies={(await cookies()).toString()}`.

### useMemoryStorage

Shares a value between every component using the same key, without persisting it: reloading the page resets it.

```tsx
import { useMemoryStorage } from "use-storage-hook";

const [filter, setFilter] = useMemoryStorage("search-filter", "");
```

### useCustomStorage

Any object implementing the `Storage` interface works. The name must end in `Storage` and identifies the backend, so hooks with the same name and key stay in sync. Pass a parser to replace JSON.

```tsx
import { MemoryStorage, useCustomStorage } from "use-storage-hook";

const store = new MemoryStorage();

const [date, setDate] = useCustomStorage("datesStorage", store, "last-visit", new Date(), {
  parse: (value) => new Date(value),
  stringify: (value) => value?.toISOString() ?? "",
});
```

The storage classes are exported for this: `MemoryStorage`, `CookieStorage` (`new CookieStorage(options)`) and `IndexedDBStorage` (get shared instances with `createIndexedDBStorage(dbName, storeName)`).

A custom storage can also:

- implement `subscribe(key, listener)` returning an unsubscribe function, to re-render hooks when it changes from outside (e.g. another tab);
- expose `isReady: boolean` and a `ready` promise, if it loads asynchronously. Hooks re-read once `ready` resolves, and the Suspense hooks wait for it.

### Suspense hooks

`useSuspenseLocalStorage`, `useSuspenseSessionStorage`, `useSuspenseIndexedDBStorage` and `useSuspenseCustomStorage` take the same arguments, but `initialValue` is required. Inside a `<Suspense>` boundary they:

- render the fallback on the server, and the real value on the client (React reports the server-side throw to `onError` / `onRecoverableError`; that is expected);
- suspend on the client until an async storage (IndexedDB) has loaded, so the stored value appears without first showing `initialValue`.

```tsx
import { Suspense } from "react";
import { useSuspenseIndexedDBStorage } from "use-storage-hook";

function Notes() {
  const [notes] = useSuspenseIndexedDBStorage<string[]>("notes", []);
  return <p>{notes.length} notes</p>;
}

<Suspense fallback={<Spinner />}>
  <Notes />
</Suspense>;
```

## API

Every hook returns `[value, setValue, removeValue]`:

- `value`: the stored value, or `initialValue` when nothing is stored (or the stored value cannot be parsed). Without `initialValue`, the type is `T | undefined`.
- `setValue(next)`: like `useState`'s setter. Functional updates read the latest stored value, so back-to-back updates compose. `setValue(undefined)` removes the key.
- `removeValue()`: deletes the key; `value` goes back to `initialValue`.

| Hook                                                       | Arguments                                             |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| `useLocalStorage`, `useSessionStorage`, `useMemoryStorage` | `(key, initialValue?)`                                |
| `useIndexedDBStorage`                                      | `(key, initialValue?, dbName?, storeName?)`           |
| `useCookieStorage`                                         | `(key, initialValue?, options?)`                      |
| `useCustomStorage`                                         | `(storageName, storage, key, initialValue?, parser?)` |
| `useSuspenseLocalStorage`, `useSuspenseSessionStorage`     | `(key, initialValue)`                                 |
| `useSuspenseIndexedDBStorage`                              | `(key, initialValue, dbName?, storeName?)`            |
| `useSuspenseCustomStorage`                                 | `(storageName, storage, key, initialValue, parser?)`  |

Notes:

- `null` is a valid value and is stored as such. Exception: IndexedDB cannot tell a stored `null` from a missing key, so it reads back as `initialValue`.
- If the browser blocks `localStorage` / `sessionStorage` (sandboxed iframes, cookies disabled), the hooks return `initialValue`, skip writes and log a warning instead of crashing.

## Server-side rendering

All hooks are safe to call on the server: they render `initialValue` (or `undefined`), and the client switches to the stored value after hydration without a mismatch error. To avoid that switch:

- use `useCookieStorage` with `CookieStorageProvider`, which renders the real value on the server; or
- use a Suspense hook, which renders the fallback on the server and the stored value on the client.

## Synchronization

All hooks using the same storage and key re-render together when the value changes, in the current tab and across tabs:

- `useLocalStorage` picks up changes from other tabs via the browser's `storage` event.
- `useIndexedDBStorage` notifies other tabs through a `BroadcastChannel` after each write commits; they re-read the key from IndexedDB. If two tabs write the same key, the last committed write wins.
- `sessionStorage` is per tab, so there is nothing to sync.
- Cookies have no cross-tab change event; `useCookieStorage` reads the latest cookie on its next update or remount.
- `useMemoryStorage` values live in one page only.

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
