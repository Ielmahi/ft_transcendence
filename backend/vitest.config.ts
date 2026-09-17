import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // Modules share one database; running files in parallel would let them
    // truncate each other's rows.
    fileParallelism: false,
  },
});
