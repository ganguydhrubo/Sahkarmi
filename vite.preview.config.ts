import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";

// Builds the real app screen for the website (website/app-preview/), run with sample data only.
// Nothing here ships in the desktop app. Build: node scripts/build-app-preview.mjs
export default defineConfig({
  root: resolve(__dirname, "src/renderer"),
  base: "./",
  plugins: [solidPlugin(), tailwindcss()],
  build: {
    outDir: resolve(__dirname, "website/app-preview"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { input: resolve(__dirname, "src/renderer/preview.html") },
  },
});
