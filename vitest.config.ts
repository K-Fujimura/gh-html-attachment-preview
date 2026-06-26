import { defineConfig } from "vitest/config";

// A dedicated config so the unit tests do not load the CRXJS build plugin,
// which expects an extension build context rather than a test runner.
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
