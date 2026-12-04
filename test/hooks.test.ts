// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { createElement, ReactNode, Suspense } from "react";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { renderToString } from "react-dom/server";
import {
  CookieStorageProvider,
  useCookieStorage,
  useMemoryStorage,
  useIndexedDBStorage,
  useLocalStorage,
  useSuspenseCustomStorage,
  useSuspenseIndexedDBStorage,
} from "../lib";

const inSuspense = (child: ReactNode) => createElement(Suspense, { fallback: "FALLBACK" }, child);

const seed = (dbName: string, key: string, value: unknown) =>
  new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("keyval");
    req.onsuccess = () => {
      const tx = req.result.transaction("keyval", "readwrite");
      tx.objectStore("keyval").put(value, key);
      tx.oncomplete = () => {
        req.result.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });

test("back-to-back functional updates compose", () => {
  const { result } = renderHook(() => useLocalStorage("count", 0));
  act(() => {
    result.current[1]((c) => c + 1);
    result.current[1]((c) => c + 1);
  });
  expect(result.current[0]).toBe(2);
});

test("corrupt stored value falls back to initialValue instead of throwing", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  localStorage.setItem("bad", "{not json");
  const { result } = renderHook(() => useLocalStorage("bad", "fallback"));
  expect(result.current[0]).toBe("fallback");
});

test('setValue(undefined) removes the key instead of storing "undefined"', () => {
  const { result } = renderHook(() => useLocalStorage<string>("undef", "init"));
  act(() => result.current[1]("x"));
  act(() => result.current[1](undefined as unknown as string));
  expect(localStorage.getItem("undef")).toBeNull();
  expect(result.current[0]).toBe("init");
});

test("a stored null is returned as null, not replaced by initialValue", () => {
  const { result } = renderHook(() => useLocalStorage<string | null>("nul", "init"));
  act(() => result.current[1](null));
  expect(result.current[0]).toBeNull();
  act(() => result.current[1]((prev) => (prev === null ? "was null" : "not null")));
  expect(result.current[0]).toBe("was null");
});

test("importing the library survives localStorage throwing SecurityError", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage")!;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get: () => {
      throw new DOMException("blocked", "SecurityError");
    },
  });
  try {
    vi.resetModules();
    const lib = await import("../lib");
    const { result } = renderHook(() => lib.useLocalStorage("blocked", "init"));
    expect(result.current[0]).toBe("init");
    act(() => result.current[1]("ignored"));
    expect(result.current[0]).toBe("init");
  } finally {
    Object.defineProperty(window, "localStorage", descriptor);
  }
});

test("useIndexedDBStorage shows the persisted value once loaded", async () => {
  await seed("seeded", "notes", ["a"]);
  const { result } = renderHook(() => useIndexedDBStorage<string[]>("notes", [], "seeded"));
  await waitFor(() => expect(result.current[0]).toEqual(["a"]));
});

test("useIndexedDBStorage hooks on the same key share writes", async () => {
  const a = renderHook(() => useIndexedDBStorage("shared", 0, "shared-db"));
  const b = renderHook(() => useIndexedDBStorage("shared", 0, "shared-db"));
  act(() => a.result.current[1](5));
  await waitFor(() => expect(b.result.current[0]).toBe(5));
});

test("useSuspenseIndexedDBStorage shows the fallback, then the stored value", async () => {
  await seed("suspense-db", "k", "stored");
  const Child = () => useSuspenseIndexedDBStorage("k", "init", "suspense-db")[0];
  render(inSuspense(createElement(Child)));
  expect(screen.getByText("FALLBACK")).toBeTruthy();
  expect(await screen.findByText("stored")).toBeTruthy();
});

test("useSuspenseCustomStorage suspends while a custom async storage loads", async () => {
  let load!: () => void;
  const data = new Map<string, string>();
  const storage = {
    isReady: false,
    ready: new Promise<void>((r) => (load = r)),
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: () => null,
    length: 0,
  };
  const Child = () => useSuspenseCustomStorage("asyncStorage", storage, "k", "init")[0];
  render(inSuspense(createElement(Child)));
  expect(screen.getByText("FALLBACK")).toBeTruthy();

  data.set("k", JSON.stringify("loaded"));
  storage.isReady = true;
  await act(async () => load());
  expect(screen.getByText("loaded")).toBeTruthy();
});

test("hydrating server fallback suspends on the client until IndexedDB loads", async () => {
  await seed("hydrate-db", "k", "stored");
  // What the server streams when the hook throws there.
  const container = document.createElement("div");
  container.innerHTML = '<!--$!--><template data-msg="x"></template>FALLBACK<!--/$-->';
  document.body.appendChild(container);
  const Child = () => useSuspenseIndexedDBStorage("k", "init", "hydrate-db")[0];
  await act(async () => {
    hydrateRoot(container, inSuspense(createElement(Child)), {
      onRecoverableError: () => {}, // expected: server threw on purpose
    });
  });
  await waitFor(() => expect(container.textContent).toBe("stored"));
});

test("useMemoryStorage shares values between hooks without persisting them", () => {
  const a = renderHook(() => useMemoryStorage("mem", 0));
  const b = renderHook(() => useMemoryStorage("mem", 0));
  act(() => a.result.current[1]((n) => n + 1));
  expect(b.result.current[0]).toBe(1);
  expect(localStorage.getItem("mem")).toBeNull();
});

test("useCookieStorage writes an encoded JSON cookie and removes it", () => {
  const a = renderHook(() => useCookieStorage("prefs", { theme: "light" }));
  const b = renderHook(() => useCookieStorage("prefs", { theme: "light" }));
  act(() => a.result.current[1]({ theme: "dark; x=1" }));
  expect(document.cookie).toContain(`prefs=${encodeURIComponent('{"theme":"dark; x=1"}')}`);
  expect(b.result.current[0]).toEqual({ theme: "dark; x=1" });
  act(() => a.result.current[2]());
  expect(document.cookie).not.toContain("prefs=");
  expect(b.result.current[0]).toEqual({ theme: "light" });
});

test("CookieStorageProvider: server HTML shows the cookie value and hydrates without mismatch", async () => {
  const header = `theme=${encodeURIComponent('"dark"')}`;
  const Child = () => createElement("p", null, useCookieStorage("theme", "light")[0]);
  const app = createElement(CookieStorageProvider, { cookies: header }, createElement(Child));
  const container = document.createElement("div");
  container.innerHTML = renderToString(app);
  expect(container.textContent).toBe("dark");

  document.cookie = `${header}; path=/`;
  const onRecoverableError = vi.fn();
  await act(async () => {
    hydrateRoot(container, app, { onRecoverableError });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container.textContent).toBe("dark");
  document.cookie = "theme=; path=/; max-age=0";
});
