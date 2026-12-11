import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // E2E (Playwright) tem runner próprio: `npm run test:e2e`
    include: ["tests/lib/**/*.test.ts", "tests/unit/**/*.test.ts"],
  },
});
