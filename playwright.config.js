// @ts-check
const { defineConfig, devices } = require("@playwright/test");

/**
 * Tests always run over HTTP, never file:// — localStorage is origin-opaque
 * on the file protocol, so the booking-persistence specs would be meaningless.
 */
const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

module.exports = defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "list" : [["list"], ["html", { open: "never" }]],

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure"
  },

  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } }
  ],

  webServer: [
    {
      command: `npx http-server . -p ${PORT} -c-1 --silent`,
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000
    },
    {
      // Mirrors GitHub Pages, which serves this repo under /Live-Lavish/
      // rather than at a domain root. See scripts/serve-subpath.js.
      command: "node scripts/serve-subpath.js",
      url: "http://127.0.0.1:4199/Live-Lavish/index.html",
      reuseExistingServer: !process.env.CI,
      timeout: 30_000
    }
  ]
});
