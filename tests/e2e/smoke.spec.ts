import { test, expect } from "@playwright/test";

// Smoke público — nenhuma credencial envolvida; seguro para CI/ambientes de preview.

test("health check responde ok", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.status).toBe("ok");
});

test("anônimo é redirecionado para /login", async ({ request }) => {
  const res = await request.get("/", { maxRedirects: 0 });
  expect([307, 308]).toContain(res.status());
  expect(res.headers()["location"]).toContain("/login");
});

test("login carrega", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: /entrar/i })).toBeVisible();
});

test("política de privacidade é pública", async ({ page }) => {
  const res = await page.goto("/privacidade");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: /privacidade/i })).toBeVisible();
});
