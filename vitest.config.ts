import solid from "vite-plugin-solid";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid({ hot: false })],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/renderer/src/setupTests.ts"],
    // Suites that boot fake agent servers can be slow on a loaded PC or CI runner.
    testTimeout: 60_000,
  },
});
