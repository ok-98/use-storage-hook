import { isSSR } from "./util";

/**
 * On the server, throw an Error (not a promise) so React renders the nearest
 * `<Suspense>` fallback and lets the client render the real content. A thrown
 * promise would make streaming SSR wait for it; a never-resolving one hangs
 * until the request is aborted.
 */
export function throwIfServer(): void {
  if (isSSR()) {
    throw new Error(
      "use-storage-hook: browser storage is not available on the server; " +
        "rendering the Suspense fallback and retrying on the client. This is expected.",
    );
  }
}

/**
 * Storage that loads asynchronously exposes `ready` (resolves once loaded) and
 * `isReady`. `IndexedDBStorage` does; custom storages can opt in the same way.
 */
type AsyncReadyStorage = { ready: PromiseLike<unknown>; isReady: boolean };

export const isLoading = (storage: unknown): storage is AsyncReadyStorage => {
  const s = storage as Partial<AsyncReadyStorage> | null;
  return s?.isReady === false && typeof s.ready?.then === "function";
};

/** On the client, suspend until an async-loaded storage is ready. */
export function suspendUntilReady(storage: unknown): void {
  if (isLoading(storage)) {
    throw storage.ready;
  }
}
