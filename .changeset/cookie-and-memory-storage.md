---
"use-storage-hook": minor
---

Add cookie and in-memory storage:

- `useCookieStorage(key, initialValue?, options?)` stores a value as a JSON cookie (`path`, `domain`, `maxAge`, `sameSite`, `secure`). Inside `CookieStorageProvider cookies={cookieHeader}`, server rendering and hydration use the request's cookie instead of `initialValue`, so there is no flash after hydration.
- `useMemoryStorage(key, initialValue?)` shares a value between components without persisting it.
- `CookieStorage` and `MemoryStorage` classes are exported for use with `useCustomStorage`.
- The bundles now start with `"use client"`, so React Server Components apps (e.g. Next.js App Router) can render `CookieStorageProvider` from a server component.
