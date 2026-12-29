import { defineConfig, devices } from "@playwright/test";

// Os testes ponta a ponta correm com os dados estáticos de `npm run dev:demo`, sem projeto
// Supabase (ver e2e/README.md). Cada teste cria os seus pedidos: podem correr ao mesmo tempo.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Partilham um `next dev`: com mais do que isto, a espera é pelo servidor.
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
    locale: "pt-AO",
    timezoneId: "Africa/Luanda",
  },
  projects: [
    { name: "mobile-390", use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } } },
    { name: "desktop-1440", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev:demo", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
