import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import dts from "vite-plugin-dts";

export default defineConfig({
  plugins: [
    react(),
    dts({
      include: ["lib/**/*"],
      exclude: ["src/**/*"],
    }),
  ],
  build: {
    lib: {
      entry: "./lib/index.ts",
      name: "UseStorageHook",
      fileName: "use-storage-hook",
    },
    rollupOptions: {
      external: ["react", "react-dom"],
      output: {
        // Hooks and CookieStorageProvider are client-only; lets RSC apps (Next.js) render the provider from a server component.
        banner: '"use client";',
        globals: {
          react: "React",
          "react-dom": "ReactDOM",
        },
      },
    },
  },
});
