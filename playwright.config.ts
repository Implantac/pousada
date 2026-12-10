import { defineConfig } from "@playwright/test";

/**
 * Smoke E2E — roda contra a instância em E2E_BASE_URL (default: local).
 * Cobre apenas rotas públicas/anônimas: nenhuma credencial é necessária.
 * Para fluxos autenticados (reserva → check-in → check-out), configure
 * E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD num .env local (nunca commitar).
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  retries: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    headless: true,
  },
});
