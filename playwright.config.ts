import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Cloud sandboxes ship a pre-installed Chromium; use it when present.
const sandboxChromium = "/opt/pw-browsers/chromium";
const launchOptions = existsSync(sandboxChromium) ? { executablePath: sandboxChromium } : {};

/**
 * E2E against a running app: `npm run dev` (or `npm run preview` for the real Workers runtime).
 * Uses the Neon dev branch only (TEST_DATABASE_URL). Mobile first.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 40_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  globalTeardown: "./e2e/teardown.ts",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "off",
    launchOptions,
    actionTimeout: 20_000,
    navigationTimeout: 90_000,
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, grepInvert: /@desktop/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, grep: /@desktop/ },
  ],
});
