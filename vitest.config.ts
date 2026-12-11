import solid from "vite-plugin-solid";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid({ hot: false })],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/renderer/src/setupTests.ts"],
    // deploy/ holds the relay's own node:test suites (run with node --test), not app tests.
    exclude: [...configDefaults.exclude, "deploy/**"],
    // Suites that boot fake agent servers can be slow on a loaded PC or CI runner.
    testTimeout: 60_000,
  },
});
