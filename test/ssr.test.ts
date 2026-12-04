// @vitest-environment node
import { createElement as h, Suspense } from "react";
import { renderToReadableStream, renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import {
  CookieStorageProvider,
  useCookieStorage,
  useSuspenseIndexedDBStorage,
  useSuspenseLocalStorage,
} from "../lib";

const streamToString = async (el: ReturnType<typeof h>) => {
  const stream = await renderToReadableStream(el, {
    onError: () => {}, // the hooks' server-side throw is expected
  });
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("stream never finished")), 2000),
  );
  await Promise.race([stream.allReady, timeout]);
  return new Response(stream).text();
};

test.each([
  ["useSuspenseLocalStorage", () => useSuspenseLocalStorage("k", "init")[0]],
  ["useSuspenseIndexedDBStorage", () => useSuspenseIndexedDBStorage("k", "init")[0]],
])("%s: streaming SSR finishes and renders the fallback", async (_, useValue) => {
  const Child = () => h("p", null, useValue());
  const html = await streamToString(h(Suspense, { fallback: h("p", null, "FALLBACK") }, h(Child)));
  expect(html).toContain("FALLBACK");
});

test("useCookieStorage renders the request cookie inside CookieStorageProvider", () => {
  const Child = () => h("p", null, useCookieStorage("theme", "light")[0]);
  const withCookie = h(
    CookieStorageProvider,
    { cookies: `a=1; theme=${encodeURIComponent('"dark"')}` },
    h(Child),
  );
  expect(renderToString(withCookie)).toContain("dark");
  expect(renderToString(h(CookieStorageProvider, { cookies: undefined }, h(Child)))).toContain(
    "light",
  );
  expect(renderToString(h(Child))).toContain("light");
});
