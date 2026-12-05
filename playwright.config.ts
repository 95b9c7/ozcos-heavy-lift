import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
/** Second app server whose reviews come from tests/fixtures/places-mock.mjs. */
export const LIVE_REVIEWS_PORT = 4174;
const MOCK_PORT = 4180;

/**
 * Smoke tests against the production build.
 * Run: npm run build && npm run test:e2e
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      // No Google API key: the page shows the static reviews.
      command: "node .output/server/index.mjs",
      env: { PORT: String(PORT) },
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: "node tests/fixtures/places-mock.mjs",
      env: { PORT: String(MOCK_PORT) },
      port: MOCK_PORT,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "node .output/server/index.mjs",
      env: {
        PORT: String(LIVE_REVIEWS_PORT),
        GOOGLE_PLACES_API_KEY: "test-key",
        GOOGLE_PLACE_ID: "test-place-id",
        GOOGLE_PLACES_API_URL: `http://127.0.0.1:${MOCK_PORT}/v1`,
      },
      url: `http://localhost:${LIVE_REVIEWS_PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
});
