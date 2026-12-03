---
"use-storage-hook": patch
---

Fix value edge cases and blocked storage:

- `setValue(undefined)` now removes the key. Before, it saved the string `"undefined"`, which then failed to parse and logged a warning on every mount.
- A stored `null` is now returned as `null` (also to functional updates) instead of being replaced by `initialValue`.
- Importing the library no longer throws when the browser blocks `localStorage`/`sessionStorage` (sandboxed iframes, cookies disabled). The hooks log a warning, return `initialValue` and skip persisting.
- `removeValue` without usable storage now warns `storage unavailable` instead of claiming the environment is not a client.
