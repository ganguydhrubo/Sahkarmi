import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import { visualizer } from "rollup-plugin-visualizer";
import type { PluginOption } from "vite";
import solid from "vite-plugin-solid";

/** `ANALYZE=1 bun run build` writes a treemap of the renderer bundle to out/analyze/renderer.html. */
const analyze: PluginOption[] = process.env.ANALYZE
  ? [
      visualizer({
        filename: "out/analyze/renderer.html",
        template: "treemap",
        gzipSize: true,
        brotliSize: false,
      }) as PluginOption,
    ]
  : [];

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
    plugins: [solid(), ...analyze],
    // Tailwind's plugin used to optimise all CSS on its way through; esbuild (already part of
    // Vite) now minifies it so the stylesheet stays small without a CSS framework.
    build: { cssMinify: "esbuild" },
  },
});
