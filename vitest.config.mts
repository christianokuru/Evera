import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

import "./tests/setup-env.ts";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/db$/, replacement: fileURLToPath(new URL("./tests/db.ts", import.meta.url)) },
      { find: /^@\//, replacement: fileURLToPath(new URL("./src/", import.meta.url)) },
      { find: /^server-only$/, replacement: fileURLToPath(new URL("./tests/server-only-stub.ts", import.meta.url)) },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["./tests/setup.ts"],
    // Integration tests hit the real dev database; run files one at a time.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
