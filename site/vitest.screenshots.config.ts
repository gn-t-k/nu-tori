import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["screenshots/**/*.test.ts"],
    restoreMocks: true,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
