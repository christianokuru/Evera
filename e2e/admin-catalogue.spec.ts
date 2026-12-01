import { expect, test } from "@playwright/test";
import { noConsent, q, signIn, uid } from "./utils";

/** Regressions found in the full audit: round prices, automatic SKUs, real photo uploads, duplicate names. */
test.describe("admin catalogue", () => {
  const admin = process.env.ADMIN_EMAIL ?? "admin@evera.test";
  test.beforeEach(async ({ page }) => noConsent(page));

  test("create a product at a round price, SKU from the name, real photo, publish, duplicate name refused @desktop", async ({ page, browser }) => {
    test.skip(!(await q(`select 1 from "user" where email = $1`, [admin])).length, "admin account is created by account-admin.spec");
    await signIn(page, admin);
    await page.waitForURL(/\/admin/);
    const name = `E2E Rose Toner ${uid()}`;
    await page.goto("/admin/products/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    const slug = await page.getByLabel("URL slug").inputValue();
    await expect(page.getByLabel("SKU")).toHaveValue(`EV-${slug.toUpperCase()}-1`);
    await page.getByLabel("Price", { exact: true }).fill("15000"); // a round price must be accepted
    await page.getByLabel("Stock", { exact: true }).fill("12");
    await page.getByTestId("save-product").click();
    await expect(page).toHaveURL(/\/admin\/products\/\d+$/);

    // Real photo: stored, converted, listed.
    await page.locator("[data-testid=image-upload-input]").last().setInputFiles("e2e/fixtures/product-photo.jpg");
    await expect(page.getByText(/1 photo uploaded/)).toBeVisible();
    await expect(page.getByTestId("product-image")).toHaveCount(1);

    // Publish; the store shows it at once.
    await page.locator("main select[name=status]:visible").selectOption("active");
    await page.locator("[data-testid=save-product]:visible").click();
    await expect(page.getByText("Product saved")).toBeVisible();
    const shopper = await browser.newPage();
    await shopper.goto(`/product/${slug}`);
    await expect(shopper.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(shopper.locator("main").getByText("₦15,000").first()).toBeVisible();
    await shopper.close();

    // Same name again: a clear message instead of "Something went wrong".
    await page.goto("/admin/products/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Price", { exact: true }).fill("15000");
    await page.getByTestId("save-product").click();
    await expect(page.getByTestId("product-error")).toHaveText(/URL slug is already used/);
  });
});
