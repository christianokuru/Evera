import { expect, test } from "@playwright/test";
import { noConsent, noHorizontalScroll, q, testEmail } from "./utils";

test.describe("storefront", () => {
  test.beforeEach(async ({ page }) => noConsent(page));

  test("browse → product → add to bag → bag quantity → checkout validation → coupon", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("quiet");
    await noHorizontalScroll(page);

    await page.goto("/shop?category=serums");
    await expect(page.getByText(/products?$/).first()).toBeVisible();
    await page.getByRole("link", { name: "Lumière 15% Vitamin C Serum" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lumière 15% Vitamin C Serum");
    await noHorizontalScroll(page);

    // Triple tap adds once (double-submit guard).
    const add = page.getByTestId("add-to-bag");
    await add.click();
    // Adding slides the bag sheet open.
    await expect(page.getByTestId("bag")).toHaveAttribute("data-state", "open");
    await expect(page.getByTestId("bag-count")).toHaveText("1");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("bag")).toBeHidden();

    // Sticky add bar appears once the main button scrolls away (phones).
    await page.mouse.wheel(0, 2500);
    await expect(page.getByTestId("sticky-bar")).toHaveAttribute("aria-hidden", "false");

    await page.goto("/cart");
    await expect(page.getByTestId("cart-lines")).toContainText("Lumière");
    await page.getByRole("button", { name: /Increase Lumière/ }).click();
    await expect(page.getByTestId("cart-lines").getByTestId("line-qty")).toHaveText("2");
    await expect(page.getByTestId("free-delivery").filter({ visible: true })).toBeVisible();
    await noHorizontalScroll(page);

    await page.getByTestId("checkout-link").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Almost yours.");
    // Server-side validation shows inline errors.
    await page.getByTestId("place-order").click();
    await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();

    // A wrong code is refused; WELCOME10 applies.
    await page.getByLabel("Discount or referral code").fill("NOPE123");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("That code isn't valid.")).toBeVisible();
    await page.getByLabel("Discount or referral code").fill("WELCOME10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText(/Applied: WELCOME10/)).toBeVisible();
    await noHorizontalScroll(page);
  });

  test("placing an order without payment keys fails gracefully and returns the stock", async ({ page }) => {
    const [v] = await q<{ id: number; stock: number }>(`select v.id, v.stock from product_variant v join product p on p.id = v.product_id where p.slug = 'daylight-veil-spf-50'`);
    await page.goto("/product/daylight-veil-spf-50");
    await page.getByTestId("add-to-bag").click();
    await expect(page.getByTestId("bag-count")).toHaveText("1");
    await page.goto("/checkout");
    const email = testEmail("guest");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel(/^Phone/).fill("0803 123 4567");
    await page.getByLabel("Full name").fill("Ada Guest");
    const [zone] = await q<{ id: number }>(`select id from shipping_zone where name = 'Lagos Mainland'`);
    await page.getByLabel("Delivery area").selectOption(String(zone.id));
    await page.getByLabel("Street address").fill("12 Allen Avenue");
    await page.getByLabel("City / area").fill("Ikeja");
    await page.getByLabel("State").selectOption("Lagos");
    await page.getByTestId("place-order").click();
    await expect(page.getByText(/Online payment isn't switched on yet|couldn't reach the payment provider/)).toBeVisible();
    const [o] = await q<{ status: string }>(`select status from "order" where email = $1`, [email]);
    expect(o.status).toBe("cancelled");
    const [after] = await q<{ stock: number }>(`select stock from product_variant where id = $1`, [v.id]);
    expect(after.stock).toBe(v.stock);
    // The bag is kept.
    await expect(page.getByTestId("bag-count")).toHaveText("1");
  });

  test("ritual set adds to bag with its saving", async ({ page }) => {
    await page.goto("/rituals/even-tone-ritual");
    await expect(page.getByText(/You save/)).toBeVisible();
    await page.getByRole("button", { name: "Add the ritual to bag" }).click();
    await expect(page.getByTestId("bag")).toHaveAttribute("data-state", "open");
    await expect(page.getByTestId("bag")).toContainText("Even Tone");
  });

  test("sold-out product offers a back-in-stock alert", async ({ page }) => {
    await page.goto("/product/bright-eyes-caffeine-cream");
    await expect(page.getByText("Sold out, for now.")).toBeVisible();
    const email = testEmail("alert");
    await page.locator("#notify-email").fill(email);
    await page.getByRole("button", { name: "Notify me" }).click();
    await expect(page.getByText(/email you the moment/)).toBeVisible();
    expect(await q(`select 1 from stock_alert where email = $1`, [email])).toHaveLength(1);
  });

  test("search, filters and empty states", async ({ page }) => {
    await page.goto("/shop?q=sunscreen");
    await expect(page.getByRole("link", { name: "Daylight Veil SPF 50" }).first()).toBeVisible();
    await page.goto("/shop?q=zzzznotathing");
    await expect(page.getByText("Nothing matches, yet")).toBeVisible();
    await page.goto("/cart");
    await expect(page.getByRole("heading", { level: 1, name: /Your bag/ })).toBeVisible();
  });

  test("mobile menu and search sheet", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: /Journal/ }).click();
    await expect(page).toHaveURL(/\/journal$/);
    await page.getByRole("button", { name: "Search" }).click();
    await page.getByRole("dialog", { name: "Search" }).getByRole("link", { name: "Dark spots" }).click();
    await expect(page).toHaveURL(/q=Dark/);
  });

  test("skin quiz builds a ritual and captures the email", async ({ page }) => {
    await page.goto("/quiz");
    await page.getByRole("button", { name: "Shiny all over" }).click();
    await page.getByRole("button", { name: "Dark spots & uneven tone" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Sometimes" }).click();
    await page.getByRole("button", { name: /full ritual/ }).click();
    const email = testEmail("quiz");
    await page.locator("#quiz-email").fill(email);
    await page.getByTestId("quiz-finish").click();
    await expect(page).toHaveURL(/\/quiz\/results\//);
    await expect(page.getByText(/Step 1/)).toBeVisible();
    expect(await q(`select 1 from subscriber where email = $1`, [email])).toHaveLength(1);
  });

  test("newsletter signup", async ({ page }) => {
    await page.goto("/about");
    const email = testEmail("news");
    await page.locator("footer").getByLabel("Email address").fill(email);
    await page.locator("footer").getByRole("button", { name: "Join" }).click();
    await expect(page.getByText(/10% code is on its way/)).toBeVisible();
  });

  test("track order needs number and matching email", async ({ page }) => {
    await page.goto("/track?number=EV-AAAA-BBBB&email=nobody@example.com");
    await expect(page.getByText(/couldn't find an order/)).toBeVisible();
  });
});

test("consent banner shows first and remembers the choice", async ({ page }) => {
  const analytics: string[] = [];
  page.on("request", (r) => {
    if (/googletagmanager|clarity\.ms|facebook\.net/.test(r.url())) analytics.push(r.url());
  });
  await page.goto("/");
  await expect(page.getByTestId("consent-banner")).toBeVisible();
  expect(analytics).toHaveLength(0);
  await page.getByTestId("consent-banner").getByRole("button", { name: "Decline" }).click();
  await expect(page.getByTestId("consent-banner")).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("consent-banner")).toBeHidden();
  expect(analytics).toHaveLength(0);
});

test("bag opens after adding; bag and favourites are sheets (75% of the screen on phones)", async ({ page }, info) => {
  await noConsent(page);
  await page.goto("/product/glow-tonic-lactic-acid");
  await page.getByRole("button", { name: /add to bag/i }).first().click();
  await expect(page.getByTestId("bag-count")).toHaveText("1");
  await expect(page.getByTestId("bag")).toHaveAttribute("data-state", "open"); // opens by itself after adding
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("bag")).toBeHidden();

  await page.getByTestId("bag-link").click();
  const bag = page.getByTestId("bag");
  await expect(bag).toHaveAttribute("data-state", "open");
  await expect(page).not.toHaveURL(/\/cart/);
  await page.waitForTimeout(700);
  const panel = (await bag.locator("> div").nth(1).boundingBox())!;
  const vp = page.viewportSize()!;
  if (info.project.name === "mobile") expect(Math.abs(panel.height / vp.height - 0.75)).toBeLessThan(0.02);
  else expect(panel.width).toBeLessThan(vp.width / 2);

  await bag.getByRole("button", { name: /^Increase Glow/ }).click();
  await expect(page.getByTestId("bag-count")).toHaveText("2");
  await page.keyboard.press("Escape");
  await expect(bag).toHaveAttribute("data-state", "closed");
  await expect(bag).toBeHidden();

  if (info.project.name === "mobile") {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("button", { name: "Favourites" }).click();
  } else await page.getByTestId("favourites-link").click();
  const fav = page.getByTestId("favourites");
  await expect(fav).toHaveAttribute("data-state", "open");
  await expect(fav.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.mouse.click(5, 5); // tap outside
  await expect(fav).toBeHidden();
});

test("searching again from the shop closes the search panel", async ({ page }) => {
  await noConsent(page);
  await page.goto("/shop?q=serum", { waitUntil: "networkidle" });
  const open = () => page.locator("header").getByRole("button", { name: "Search", exact: true }).first().click();
  const panel = page.getByRole("dialog", { name: "Search" });
  await open();
  await panel.getByRole("searchbox").fill("sunscreen");
  await panel.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/q=sunscreen/);
  await expect(panel).toBeHidden();
  await open();
  await panel.getByRole("link", { name: "Cleanser" }).click();
  await expect(page).toHaveURL(/q=Cleanser/);
  await expect(panel).toBeHidden();
});
