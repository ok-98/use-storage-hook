import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCookieStorage } from "../lib";
import { Section } from "./Section";

const meta = {
  title: "cookies",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const ThemeDemo = () => {
  const [theme, setTheme, removeTheme] = useCookieStorage<"light" | "dark">("theme", "light", {
    maxAge: 60 * 60 * 24 * 365,
  });
  return (
    <Section
      title="Theme cookie"
      description="Stored in a cookie for a year, so a server could render it. Check document.cookie in devtools."
      background={theme === "dark" ? "#333" : undefined}
    >
      <button onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}>
        Switch to {theme === "dark" ? "light" : "dark"}
      </button>{" "}
      <button onClick={removeTheme}>Delete cookie</button>
    </Section>
  );
};

export const Theme: Story = { render: () => <ThemeDemo /> };
