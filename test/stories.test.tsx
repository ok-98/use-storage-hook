// @vitest-environment jsdom
import "fake-indexeddb/auto";
import React from "react";
import { composeStories } from "@storybook/react-vite";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import * as cookieStories from "../src/Cookie.stories";
import * as indexedDBStories from "../src/IndexedDB.stories";
import * as localStorageStories from "../src/LocalStorage.stories";
import * as memoryStories from "../src/Memory.stories";
import * as sessionStorageStories from "../src/SessionStorage.stories";

const local = composeStories(localStorageStories);
const session = composeStories(sessionStorageStories);
const idb = composeStories(indexedDBStories);
const cookie = composeStories(cookieStories);
const memory = composeStories(memoryStories);

afterEach(cleanup);

test.each(Object.entries({ ...local, ...session, ...idb, ...cookie, ...memory }))(
  "%s renders",
  (_, Story) => {
    const { container } = render(<Story />);
    expect(container.querySelector("h2")).toBeTruthy();
  },
);

test("UserName persists across remounts", () => {
  const first = render(<local.UserName />);
  fireEvent.change(screen.getByPlaceholderText("Enter your name"), { target: { value: "Ada" } });
  expect(screen.getByText("Ada")).toBeTruthy();
  first.unmount();
  render(<local.UserName />);
  expect(screen.getByText("Ada")).toBeTruthy();
});

test("TodoList adds, toggles and clears", () => {
  render(<local.TodoList />);
  const input = screen.getByPlaceholderText("Add a new todo");
  fireEvent.change(input, { target: { value: "Write stories" } });
  fireEvent.keyDown(input, { key: "Enter" });
  fireEvent.click(screen.getByRole("checkbox"));
  expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByText("Clear all"));
  expect(screen.getByText("No todos yet. Add one above!")).toBeTruthy();
});

test("SyncedComponents keeps both inputs in sync", () => {
  render(<local.SyncedComponents />);
  const [a, b] = screen.getAllByRole("textbox") as HTMLInputElement[];
  fireEvent.change(a, { target: { value: "hello" } });
  expect(b.value).toBe("hello");
});

test("Counter increments, decrements and resets", () => {
  render(<session.Counter />);
  fireEvent.click(screen.getByText("Increment"));
  fireEvent.click(screen.getByText("Increment"));
  fireEvent.click(screen.getByText("Decrement"));
  expect(screen.getByText("1")).toBeTruthy();
  fireEvent.click(screen.getByText("Reset"));
  expect(screen.getByText("0")).toBeTruthy();
});

test("Notes adds and deletes a note", async () => {
  render(<idb.Notes />);
  fireEvent.change(screen.getByPlaceholderText("Note title"), { target: { value: "First" } });
  fireEvent.click(screen.getByText("Add note"));
  expect(await screen.findByText("First")).toBeTruthy();
  fireEvent.click(screen.getByText("Delete"));
  expect(await screen.findByText("No notes yet. Create one above!")).toBeTruthy();
});

test("Preferences updates and resets", async () => {
  render(<idb.Preferences />);
  fireEvent.click(screen.getByRole("checkbox"));
  expect(await screen.findByText(/"notifications": false/)).toBeTruthy();
  fireEvent.click(screen.getByText("Reset to defaults"));
  expect(await screen.findByText(/"notifications": true/)).toBeTruthy();
});
