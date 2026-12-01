import type http from "node:http";
import { expect, test } from "@playwright/test";
import { startFakePaystack } from "./fake-paystack";
import { noConsent, q, testEmail } from "./utils";

/**
 * Full payment journey against a fake Paystack. Needs the app started with
 *   PAYSTACK_API_BASE=http://localhost:4010 PAYSTACK_SECRET_KEY=sk_test_fake npm run dev
 * and E2E_FAKE_PAYSTACK=1 for this run. Skipped otherwise.
 */
test.describe("payment", () => {
  test.skip(!process.env.E2E_FAKE_PAYSTACK, "set E2E_FAKE_PAYSTACK=1 and start the app with PAYSTACK_API_BASE");
  let server: http.Server | undefined;
  test.beforeAll(async () => {
    server = await startFakePaystack().catch(() => undefined); // may already be running
  });
  test.afterAll(() => server?.close());
  test.beforeEach(async ({ page }) => noConsent(page));

  test("failed payment → clear message → retry → paid → thank you with an empty bag", async ({ page }) => {
    const email = testEmail("pay");
    await page.goto("/product/glow-tonic-lactic-acid", { waitUntil: "networkidle" });
    await page.locator("[data-testid=add-to-bag]:visible").click();
    await expect(page.getByTestId("bag").getByTestId("line-qty")).toHaveText(["1"]);
    await page.getByTestId("sheet-checkout").click();
    await page.waitForURL(/\/checkout$/);
    await page.waitForLoadState("networkidle");
    await page.locator("#co-email").fill(email);
    await page.locator("#co-phone").fill("0803 123 4567");
    await page.locator("#co-name").fill("E2E Payer");
    const [zone] = await q<{ id: number }>(`select id from shipping_zone order by sort limit 1`);
    await page.locator("#co-zoneId").selectOption(String(zone.id));
    await page.locator("#co-addressLine").fill("12 Admiralty Way");
    await page.locator("#co-city").fill("Lekki");
    await page.locator("#co-state").selectOption("Lagos");
    await page.getByTestId("place-order").click();

    await page.waitForURL(/localhost:4010\/pay\//).catch(async (e) => {
      throw new Error(`Paystack page not reached; on screen: ${(await page.locator("aside [role=alert], [id$='-err']").allTextContents()).join(" | ")} (${e.message})`);
    });
    await page.click("#fail");
    await expect(page.getByRole("heading", { name: /payment didn.t go through/i })).toBeVisible();

    await page.getByRole("button", { name: "Try payment again" }).click(); // needs a fresh reference
    await page.waitForURL(/localhost:4010\/pay\//);
    await page.click("#pay");
    await expect(page.getByRole("heading", { name: /Thank you/ })).toBeVisible();
    await expect(page.getByTestId("bag-count")).toHaveCount(0); // header agrees straight away
    const [order] = await q<{ status: string }>(`select status from "order" where email = $1`, [email]);
    expect(order.status).toBe("confirmed");
  });
});
