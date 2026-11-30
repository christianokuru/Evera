import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { Pool } from "pg";

export const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 2 });
export const q = async <T = Record<string, unknown>>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];

export const uid = () => Math.random().toString(36).slice(2, 8);
export const testEmail = (tag: string) => `e2e-${tag}-${uid()}@example.com`;
export const PASSWORD = "Glow-Ritual-2026";

/** Skip the cookie banner (tests for the banner itself opt out). */
export async function noConsent(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("ev_consent", "declined");
    } catch {}
  });
}

/** Read the newest verification/reset link for an email from the dev server log (emails are logged without RESEND_API_KEY). */
export async function linkFromLog(email: string, pattern = /https?:\/\/\S+(verify-email|reset-password)\S*/g) {
  const log = process.env.DEV_LOG ?? "/tmp/dev.log";
  for (let i = 0; i < 40; i++) {
    const text = readFileSync(log, "utf8");
    const at = text.lastIndexOf(`to=${email}`);
    if (at >= 0) {
      const m = text.slice(at).match(pattern);
      if (m) return m[0].replace(/[).,]+$/, "");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email link found for ${email}`);
}

export async function signUpAndVerify(page: Page, email: string, name = "E2E Customer") {
  await page.goto("/sign-up");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByTestId("check-email")).toBeVisible();
  const link = await linkFromLog(email);
  await page.goto(link);
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
