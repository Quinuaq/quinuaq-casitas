import { test, expect } from "@playwright/test";

const PUBLIC = [
  "/",
  "/casitas",
  "/casitas/betsy",
  "/el-lugar",
  "/contacto",
  "/libro-de-reclamaciones",
  "/privacidad",
];

for (const path of PUBLIC) {
  test(`${path}: carga, un h1, canonical y sin desborde`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test("cabeceras de seguridad", async ({ request }) => {
  const res = await request.get("/");
  expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
});

test("el panel de administración no se guarda en caché", async ({ request }) => {
  const res = await request.get("/admin/login");
  expect(res.headers()["cache-control"]).toContain("no-store");
});

test("las fotos ofrecen versiones reducidas (srcset)", async ({ page }) => {
  await page.goto("/casitas");
  const withSrcset = await page.locator("img[srcset]").count();
  expect(withSrcset).toBeGreaterThan(0);
});
