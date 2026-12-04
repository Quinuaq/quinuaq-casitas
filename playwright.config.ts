import { defineConfig, devices } from "@playwright/test";

/**
 * Pruebas de humo de las páginas públicas.
 * Uso: npm run build && npx wrangler dev (en .output) y luego BASE_URL=http://127.0.0.1:8787 npx playwright test
 */
export default defineConfig({
  testDir: "tests",
  timeout: 30_000,
  use: {
    baseURL: process.env.BASE_URL ?? "http://127.0.0.1:8787",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] } },
    { name: "movil", use: { ...devices["Pixel 7"] } },
  ],
});
