import { defineConfig, configDefaults } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    fileParallelism: false,
    include: ["tests/**/*.test.ts"],
    exclude: [...configDefaults.exclude, "**/e2e.test.ts", "**/*.e2e.test.ts", "tests/e2e.test.ts", "tests/e2e/**"],
    globals: true,
    environment: "node",
    server: {
      deps: {
        external: ["better-sqlite3", "sharp"],
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
    },
  },
});

