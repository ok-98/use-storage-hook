import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useSessionStorage } from "../lib";
import { Section } from "./Section";

const meta = {
  title: "sessionStorage",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const CounterDemo = () => {
  const [count, setCount, removeCount] = useSessionStorage<number>("sessionCount", 0);
  return (
    <Section
      title="Session counter"
      description="Persists across reloads, but only for this browser tab. Closing the tab resets it."
    >
      <div style={{ fontSize: "2rem", margin: "1rem 0" }}>
        Count: <strong>{count}</strong>
      </div>
      <button onClick={() => setCount((c) => c + 1)} style={{ marginRight: "0.5rem" }}>
        Increment
      </button>
      <button onClick={() => setCount((c) => c - 1)} style={{ marginRight: "0.5rem" }}>
        Decrement
      </button>
      <button onClick={removeCount}>Reset</button>
    </Section>
  );
};

export const Counter: Story = { render: () => <CounterDemo /> };
