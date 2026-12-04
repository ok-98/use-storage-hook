import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemoryStorage } from "../lib";
import { Section } from "./Section";

const meta = {
  title: "memory",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const Counter = ({ label }: { label: string }) => {
  const [count, setCount] = useMemoryStorage("memoryCount", 0);
  return (
    <button onClick={() => setCount((c) => c + 1)} style={{ marginRight: "0.5rem" }}>
      {label}: {count}
    </button>
  );
};

const SharedCounterDemo = () => (
  <Section
    title="Shared in-memory counter"
    description="Both buttons share one value. Nothing is persisted: reload resets it."
  >
    <Counter label="A" />
    <Counter label="B" />
  </Section>
);

export const SharedCounter: Story = { render: () => <SharedCounterDemo /> };
