import tailwindcss from "@tailwindcss/vite";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import solid from "vite-plugin-solid";

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        // The knowledge worker runs as its own utility process, so it is emitted
        // as out/main/knowledge-worker.js beside the main bundle.
        input: {
          index: "src/main/index.ts",
          "knowledge-worker": "src/backend/knowledge/knowledge-worker.ts",
        },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        output: {
          format: "cjs",
          entryFileNames: "[name].cjs",
        },
      },
    },
  },
  renderer: {
    plugins: [solid(), tailwindcss()],
  },
});
