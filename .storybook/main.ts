import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.tsx"],
  framework: "@storybook/react-vite",
  // Prop docgen does not support TypeScript 7 yet, and these stories take no args.
  typescript: { reactDocgen: false },
  // The project vite.config.ts is the library build; drop its .d.ts emitter here.
  viteFinal: (config) => ({
    ...config,
    plugins: config.plugins?.flat().filter((p) => !(p && "name" in p && p.name.includes("dts"))),
  }),
};

export default config;
