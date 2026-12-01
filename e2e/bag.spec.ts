import { expect, test, type Page } from "@playwright/test";
import { noConsent, q } from "./utils";

/**
 * Every bag action must change the screen instantly (well before the server answers)
 * and end with the saved bag matching what the customer sees.
 */
const INSTANT = { timeout: 700 };

async function savedQtys(page: Page) {
  const id = (await page.context().cookies()).find((c) => c.name === "ev_cart")?.value;
  if (!id) return [];
  const rows = await q<{ qty: number }>(`select qty from cart_item where cart_id = $1 order by id`, [id]);
  return rows.map((r) => r.qty);
}

async function addFromProduct(page: Page, slug: string) {
  await page.goto(`/product/${slug}`, { waitUntil: "networkidle" }); // page fully started
  await page.locator("[data-testid=add-to-bag]:visible").click();
}

for (const tag of ["", " @desktop"]) {
  test.describe(`bag${tag}`, () => {
    test.beforeEach(async ({ page }) => noConsent(page));

    test(`add opens the bag at once; +, −, quick taps and remove are instant and saved${tag}`, async ({ page }) => {
      const bag = page.getByTestId("bag");
      await addFromProduct(page, "glow-tonic-lactic-acid");
      // Opens immediately, before the server has answered.
      await expect(bag).toHaveAttribute("data-state", "open", INSTANT);
      await expect(bag.getByTestId("line-qty")).toHaveText(["1"], { timeout: 30_000 });
      await expect(page.getByTestId("bag-count")).toHaveText("1");

      const plus = bag.getByRole("button", { name: /^Increase Glow/ });
      const minus = bag.getByRole("button", { name: /^Decrease Glow/ });
      await expect(minus).toBeDisabled();

      await plus.click();
      await expect(bag.getByTestId("line-qty")).toHaveText(["2"], INSTANT);
      await expect(page.getByTestId("bag-count")).toHaveText("2", INSTANT);
      await expect(bag.getByTestId("sheet-subtotal")).toHaveText("₦35,000", INSTANT);

      // Quick taps: every one counts, nothing locks.
      await plus.click();
      await plus.click();
      await plus.click();
      await expect(bag.getByTestId("line-qty")).toHaveText(["5"], INSTANT);
      await minus.click();
      await expect(bag.getByTestId("line-qty")).toHaveText(["4"], INSTANT);
      await expect.poll(() => savedQtys(page), { timeout: 30_000 }).toEqual([4]);
      await expect(bag.getByTestId("line-qty")).toHaveText(["4"]);

      // Close, add a second product, reopen from the icon.
      await page.keyboard.press("Escape");
      await expect(bag).toBeHidden();
      await addFromProduct(page, "lumiere-vitamin-c-serum");
      await expect(bag).toHaveAttribute("data-state", "open", INSTANT);
      await expect(bag.getByTestId("line-qty")).toHaveText(["4", "1"], { timeout: 30_000 });
      await expect(page.getByTestId("bag-count")).toHaveText("5");
      await page.keyboard.press("Escape");
      await expect(bag).toBeHidden();
      await page.getByTestId("bag-link").click();
      await expect(bag).toHaveAttribute("data-state", "open", INSTANT);

      // Remove both: instant, then the empty bag.
      await bag.getByRole("button", { name: /^Remove Glow/ }).click();
      await expect(bag.getByTestId("line-qty")).toHaveText(["1"], INSTANT);
      await expect(page.getByTestId("bag-count")).toHaveText("1", INSTANT);
      await bag.getByRole("button", { name: /^Remove Lumi/ }).click();
      await expect(bag.getByText("Your bag is")).toBeVisible(INSTANT);
      await expect(page.getByTestId("bag-count")).toHaveCount(0, INSTANT);
      await expect.poll(() => savedQtys(page), { timeout: 30_000 }).toEqual([]);
    });

    test(`second item added after tapping through pages stays in the bag${tag}`, async ({ page }) => {
      const bag = page.getByTestId("bag");
      await page.goto("/shop", { waitUntil: "networkidle" });
      await page.locator('main a[href="/product/glow-tonic-lactic-acid"]:visible').first().click();
      await page.waitForURL(/glow-tonic/);
      await page.locator("[data-testid=add-to-bag]:visible").click();
      await expect(bag.getByTestId("line-qty")).toHaveText(["1"], { timeout: 30_000 });
      await page.keyboard.press("Escape");
      await expect(bag).toBeHidden();
      // Back to the shop by the browser's back button, then another product by tapping it.
      await page.goBack();
      await page.waitForURL(/\/shop/);
      await page.locator('main a[href="/product/lumiere-vitamin-c-serum"]:visible').first().click();
      await page.waitForURL(/lumiere/);
      await page.locator("[data-testid=add-to-bag]:visible").click();
      await expect(bag.getByTestId("line-qty")).toHaveText(["1", "1"], { timeout: 30_000 });
      // …and it stays there.
      await page.waitForTimeout(4000);
      await expect(bag.getByTestId("line-qty")).toHaveText(["1", "1"]);
      await expect(page.getByTestId("bag-count")).toHaveText("2");
      await expect.poll(() => savedQtys(page), { timeout: 30_000 }).toEqual([1, 1]);
      // A fresh page load agrees.
      await page.reload();
      await expect(page.getByTestId("bag-count")).toHaveText("2");
    });

    test(`bag page: +, − and remove are instant and survive a reload${tag}`, async ({ page }) => {
      await addFromProduct(page, "glow-tonic-lactic-acid");
      await expect(page.getByTestId("bag-count")).toHaveText("1", { timeout: 30_000 });
      await page.goto("/cart");
      const list = page.getByTestId("cart-lines");
      await list.getByRole("button", { name: /^Increase Glow/ }).click();
      await list.getByRole("button", { name: /^Increase Glow/ }).click();
      await expect(list.getByTestId("line-qty")).toHaveText(["3"], INSTANT);
      await expect(page.getByTestId("bag-count")).toHaveText("3", INSTANT); // header follows the page
      await expect(page.getByTestId("checkout-link")).toContainText("₦52,500", INSTANT);
      await list.getByRole("button", { name: /^Decrease Glow/ }).click();
      await expect(list.getByTestId("line-qty")).toHaveText(["2"], INSTANT);
      await expect.poll(() => savedQtys(page), { timeout: 30_000 }).toEqual([2]);
      await page.reload();
      await expect(page.getByTestId("cart-lines").getByTestId("line-qty")).toHaveText(["2"]);
      await page.getByTestId("cart-lines").getByRole("button", { name: /^Remove Glow/ }).click();
      await expect(page.locator("main").getByText("Your bag is")).toBeVisible(INSTANT);
      await expect.poll(() => savedQtys(page), { timeout: 30_000 }).toEqual([]);
    });
  });
}
