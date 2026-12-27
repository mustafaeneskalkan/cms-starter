import { defineConfig, devices } from "@playwright/test";

const CMS_PORT = 3100;
const BACKEND_PORT = 4100;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${CMS_PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node tests/e2e/mock-backend.mjs",
      url: `http://localhost:${BACKEND_PORT}/health`,
      env: { PORT: String(BACKEND_PORT) },
    },
    {
      // The rewrites to BACKEND_URL are fixed at build time.
      command: `npm run build && npm run start -- -p ${CMS_PORT}`,
      url: `http://localhost:${CMS_PORT}/login`,
      timeout: 180_000,
      env: {
        // Kept between runs, so tests must create entries with unique titles.
        DATA_DIR: "node_modules/.cache/cms-e2e-data",
        BACKEND_URL: `http://localhost:${BACKEND_PORT}`,
        ACCESS_TOKEN_COOKIE_NAME: "accessToken",
        NEXT_PUBLIC_CSRF_COOKIE_NAME: "XSRF-TOKEN",
      },
    },
  ],
});
