import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    // E2E (Playwright) tem runner próprio: `npm run test:e2e`
    include: ["tests/lib/**/*.test.ts", "tests/unit/**/*.test.ts"],
  },
});
