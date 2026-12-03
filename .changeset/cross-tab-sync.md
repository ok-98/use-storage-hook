---
"use-storage-hook": minor
---

Sync across tabs and fix IndexedDB persistence edge cases:

- `useLocalStorage` now updates when another tab changes the same key (via the browser `storage` event).
- `useIndexedDBStorage` now updates when another tab changes the same key: `IndexedDBStorage` broadcasts each committed write on a `BroadcastChannel`, and other tabs re-read the key. A tab's own newer pending write is never overwritten by an older remote one.
- `IndexedDBStorage` gains `subscribe(key, listener)`; hooks re-render even when the storage is changed outside React. Custom storages can implement `subscribe` too.
- Using a new store name in an existing database (e.g. `useIndexedDBStorage(key, value, "AppStorage", "settings")`) now creates the store instead of silently keeping data in memory only.
- `IndexedDBStorage.setItem` stores a `structuredClone` of the value: values IndexedDB cannot store (functions, DOM nodes) are rejected immediately instead of appearing saved until reload, and mutating an object after saving it no longer changes what is persisted.
