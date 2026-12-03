// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import {
  createIndexedDBStorage,
  IndexedDBStorage,
  useIndexedDBStorage,
  useLocalStorage,
} from "../lib";

/** A separate instance stands in for another tab: own cache, own BroadcastChannel. */
const tab = async (db: string, store?: string) => {
  const storage = new IndexedDBStorage(db, store);
  await storage.ready;
  return storage;
};

/** Resolves once every write queued so far on `storage` has committed. */
const flushed = (storage: IndexedDBStorage) =>
  waitFor(() =>
    expect((storage as unknown as { pending: Map<string, number> }).pending.size).toBe(0),
  );

test("creates a missing object store in an existing database", async () => {
  const keyval = await tab("upgrade-db");
  keyval.setItem("a", "1" as never);
  await flushed(keyval);

  const other = await tab("upgrade-db", "other");
  other.setItem("b", "2" as never);
  await flushed(other);

  expect((await tab("upgrade-db", "other")).getItem("b")).toBe("2");
  // The original store survives the version upgrade and keeps working.
  keyval.setItem("a", "3" as never);
  await flushed(keyval);
  expect((await tab("upgrade-db")).getItem("a")).toBe("3");
});

test("setItem stores a snapshot and rejects values IndexedDB cannot store", async () => {
  const storage = await tab("clone-db");
  const obj = { n: 1 };
  storage.setItem("o", obj as never);
  obj.n = 2;
  await flushed(storage);
  expect((await tab("clone-db")).getItem("o")).toEqual({ n: 1 });

  expect(() => storage.setItem("fn", (() => 1) as never)).toThrow();
  expect(storage.getItem("fn")).toBeNull();
});

test("hook keeps the previous value when the new one cannot be stored", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { result } = renderHook(() => useIndexedDBStorage<unknown>("v", "init", "clone-hook-db"));
  await waitFor(() => expect(result.current[0]).toBe("init"));
  act(() => result.current[1](() => () => 1));
  expect(result.current[0]).toBe("init");
});

test("writes, removals and clear reach another tab", async () => {
  const a = await tab("tabs-db");
  const b = await tab("tabs-db");
  const onChange = vi.fn();
  b.subscribe("k", onChange);

  a.setItem("k", { v: 1 } as never);
  await waitFor(() => expect(b.getItem("k")).toEqual({ v: 1 }));
  expect(onChange).toHaveBeenCalled();

  a.removeItem("k");
  await waitFor(() => expect(b.getItem("k")).toBeNull());

  a.setItem("x", "1" as never);
  await waitFor(() => expect(b.getItem("x")).toBe("1"));
  a.clear();
  await waitFor(() => expect(b.length).toBe(0));
});

test("a remote update does not overwrite this tab's newer pending write", async () => {
  const a = await tab("race-db");
  const b = await tab("race-db");
  a.setItem("k", "from-a" as never);
  b.setItem("k", "from-b" as never); // queued after a's write
  await flushed(a);
  await flushed(b);
  await waitFor(() => expect(a.getItem("k")).toBe("from-b"));
  expect(b.getItem("k")).toBe("from-b");
});

test("useIndexedDBStorage re-renders when the storage changes outside React", async () => {
  const { result } = renderHook(() => useIndexedDBStorage("ext", 0, "external-db"));
  await waitFor(() => expect(result.current[0]).toBe(0));
  act(() => createIndexedDBStorage("external-db").setItem("ext", 7 as never));
  expect(result.current[0]).toBe(7);
});

test("useLocalStorage picks up changes from other tabs", () => {
  const { result } = renderHook(() => useLocalStorage("cross", "init"));
  act(() => {
    // What the browser does when another tab writes this key.
    localStorage.setItem("cross", JSON.stringify("other tab"));
    window.dispatchEvent(new StorageEvent("storage", { key: "cross", storageArea: localStorage }));
  });
  expect(result.current[0]).toBe("other tab");
});
