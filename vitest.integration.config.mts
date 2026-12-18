import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname),
      "server-only": path.resolve(import.meta.dirname, "tests/setup/server-only-stub.ts"),
    },
  },
  // The PDF document is written in JSX (the site build uses its own transform).
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    // threads and forks fail with "Vitest failed to find the current suite" on Vitest 5.1 + Node 24.
    pool: "vmThreads",
    include: ["tests/integration/**/*.test.ts"],
    // One integration run at a time per database: the second stops at once and names the first.
    globalSetup: ["tests/setup/integration-lock.ts"],
    setupFiles: ["tests/setup/load-env.ts", "tests/setup/email-simulation.ts", "tests/setup/clean-detached-orders.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
