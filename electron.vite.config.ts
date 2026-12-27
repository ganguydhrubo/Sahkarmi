import { resolve } from "node:path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import { visualizer } from "rollup-plugin-visualizer";
import type { Plugin, PluginOption } from "vite";
import solid from "vite-plugin-solid";
import { splitWordTables } from "./scripts/split-word-tables";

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

/**
 * Chromium reads WOFF2, so the older WOFF copies the font packages list as a fallback are never
 * fetched: drop them from the CSS and they are not built or shipped.
 */
function woff2Only(): Plugin {
  return {
    name: "sahkarmi-woff2-only",
    enforce: "pre",
    transform(code, id) {
      if (!/@fontsource|katex/.test(id) || !id.split("?")[0]?.endsWith(".css")) return null;
      return code.replace(/,\s*url\([^)]*\.(woff|ttf)\)\s*format\(["'](woff|truetype)["']\)/g, "");
    },
  };
}

/** The Latin Inter face is needed for the first paint: ask for it before the CSS is read. */
function preloadInter(): Plugin {
  return {
    name: "sahkarmi-preload-inter",
    transformIndexHtml: {
      order: "post",
      handler(html, context) {
        const file = Object.keys(context.bundle ?? {}).find((name) =>
          /inter-latin-wght-normal[^/]*\.woff2$/.test(name),
        );
        if (!file) return html;
        return html.replace(
          "</head>",
          `  <link rel="preload" href="./${file}" as="font" type="font/woff2" crossorigin />\n  </head>`,
        );
      },
    },
  };
}

export default defineConfig({
  main: {
    // The team engine is built into its own chunk: left outside it is 559 small files, and
    // reading them one by one held the main process for 8 to 11 seconds on a cold disk (70).
    plugins: [externalizeDepsPlugin({ exclude: ["@langchain/core", "@langchain/langgraph"] })],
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
    plugins: [
      splitWordTables(resolve("src/renderer/src")),
      solid(),
      woff2Only(),
      preloadInter(),
      ...analyze,
    ],
    // Tailwind's plugin used to optimise all CSS on its way through; esbuild (already part of
    // Vite) now minifies it so the stylesheet stays small without a CSS framework.
    build: { cssMinify: "esbuild" },
  },
});
