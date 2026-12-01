import { expect, test } from "@playwright/test";
import { PASSWORD, linkFromLog, noConsent, noHorizontalScroll, q, signIn, signUpAndVerify, testEmail, uid } from "./utils";

test.describe.configure({ mode: "serial" });

test.describe("customer account", () => {
  test.beforeEach(async ({ page }) => noConsent(page));

  test("sign up → verify by email → account pages, settings, favourites, data export, delete", async ({ page }) => {
    const email = testEmail("cust");
    // Weak password is refused inline (mirrors the server rule).
    await page.goto("/sign-up");
    await page.getByLabel("Full name").fill("Ngozi Test");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Password too weak: it must be at least 8 characters.")).toBeVisible();

    await signUpAndVerify(page, email, "Ngozi Test");
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ngozi");
    await expect(page.getByTestId("account-tabbar")).toBeVisible();
    await noHorizontalScroll(page);

    // Rewards: referral code exists.
    await page.getByTestId("account-tabbar").getByRole("link", { name: /Rewards/ }).click();
    await expect(page.getByTestId("referral-code")).toHaveText(/^NGOZI-[A-Z0-9]{4}$/);

    // Favourite from a product page, then see it saved.
    await page.goto("/product/velvet-barrier-cream");
    await page.getByRole("button", { name: "Save to favourites" }).click();
    await expect(page.getByText("Saved to favourites")).toBeVisible();
    await page.goto("/account/favourites");
    await expect(page.getByRole("link", { name: "Velvet Barrier Cream" }).first()).toBeVisible();

    // Reviews are for verified buyers only.
    await page.goto("/product/velvet-barrier-cream#reviews");
    await page.getByRole("button", { name: "Write a review" }).click();
    await page.getByRole("radio", { name: "5 stars" }).click();
    await page.getByLabel("Your skin type").selectOption("dry");
    await page.getByLabel("Your review").fill("Lovely texture and my skin feels so soft after a week of use.");
    await page.getByRole("button", { name: "Submit review" }).click();
    await expect(page.getByText(/verified buyers/)).toBeVisible();

    // Settings: address, marketing toggle, data export.
    await page.goto("/account/settings");
    await page.getByRole("button", { name: "Add an address" }).click().catch(() => undefined);
    await page.getByLabel("Recipient").fill("Ngozi Test");
    await page.getByLabel("Phone", { exact: true }).last().fill("08031234567");
    await page.getByLabel("Street address").fill("5 Bourdillon Road");
    await page.getByLabel("City / area").fill("Ikoyi");
    const [zone] = await q<{ id: number }>(`select id from shipping_zone where name = 'Lagos Island'`);
    await page.getByLabel("Delivery area").selectOption(String(zone.id));
    await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByText("Address saved")).toBeVisible();
    await page.getByTestId("marketing-toggle").check();
    await expect(page.getByText(/hear about new launches/)).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByTestId("export-data").click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("evera-my-data.json");

    // Delete account: wrong password refused, then deleted.
    await page.getByLabel("Confirm with your password").fill("wrong-password");
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(page.getByText("That password isn't right.")).toBeVisible();
    await page.getByLabel("Confirm with your password").fill(PASSWORD);
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(page).toHaveURL(/deleted=1/);
    expect(await q(`select 1 from "user" where email = $1`, [email])).toHaveLength(0);
  });

  test("password reset by email", async ({ page }) => {
    const email = testEmail("reset");
    await signUpAndVerify(page, email);
    await page.context().clearCookies();
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/reset link is on its way/)).toBeVisible();
    const link = await linkFromLog(email, /https?:\/\/\S+reset-password\S*/g);
    await page.goto(link);
    await page.getByLabel("New password").fill("Another-Glow-2026");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText(/Password updated/)).toBeVisible();
  });
});

test.describe("admin", () => {
  const admin = process.env.ADMIN_EMAIL ?? "admin@evera.test";
  test.beforeEach(async ({ page }) => noConsent(page));

  test("admin signs up, lands on /admin and runs the shop @desktop", async ({ page }) => {
    const exists = await q(`select 1 from "user" where email = $1`, [admin]);
    if (!exists.length) await signUpAndVerify(page, admin, "Amara Admin");
    else {
      await q(`update "user" set email_verified = true where email = $1`, [admin]);
      await q(`delete from account where user_id = (select id from "user" where email = $1)`, [admin]);
      await q(`delete from "user" where email = $1`, [admin]);
      await signUpAndVerify(page, admin, "Amara Admin");
    }
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByTestId("admin-sidebar")).toBeVisible();
    await expect(page.getByTestId("sales-chart")).toBeVisible();
    await page.getByTestId("range-switch").getByRole("link", { name: "7 days" }).click();
    await expect(page).toHaveURL(/range=7/);

    // Coupon
    await page.goto("/admin/coupons");
    const code = `E2E${uid().toUpperCase()}`;
    await page.getByTestId("coupon-form").getByLabel("Code").fill(code);
    await page.getByTestId("create-coupon").click();
    await expect(page.getByText(`Coupon ${code} created`)).toBeVisible();

    // Inline stock edit (start from a known value so the test can run again)
    await q(`update product_variant set stock = 40 where product_id = (select id from product where slug = 'glow-tonic-lactic-acid')`);
    await page.goto("/admin/products?q=Glow%20Tonic");
    const stock = page.getByTestId("stock-input").first();
    await stock.fill("29");
    await stock.press("Enter");
    await expect(page.getByText("Stock set to 29")).toBeVisible();

    // Fake image upload is rejected
    const [p] = await q<{ id: number }>(`select id from product where slug = 'glow-tonic-lactic-acid'`);
    await page.goto(`/admin/products/${p.id}`);
    await page.getByTestId("image-upload-input").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<?php echo 1; ?> definitely not an image") });
    await expect(page.getByTestId("upload-error")).toContainText("isn't a real image");

    // Orders + CSV export
    await page.goto("/admin/orders");
    const csv = await page.request.get("/api/admin/orders.csv");
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");

    // Settings: invalid WhatsApp refused, valid one shows the button on the store
    await page.goto("/admin/settings");
    await page.getByLabel("WhatsApp number").fill("12");
    await page.getByTestId("save-settings").click();
    await expect(page.getByTestId("settings-error")).toBeVisible();
    await page.getByLabel("WhatsApp number").fill("0803 123 4567");
    await page.getByLabel("Announcement banner (desktop)").fill("E2E banner: complimentary delivery this week");
    await page.getByTestId("save-settings").click();
    await expect(page.getByText("Settings saved")).toBeVisible();
    await page.goto("/");
    await expect(page.getByText("E2E banner: complimentary delivery this week")).toBeVisible();
    await expect(page.getByTestId("whatsapp-button")).toBeVisible();
    // reset
    await page.goto("/admin/settings");
    await page.getByLabel("WhatsApp number").fill("");
    await page.getByLabel("Announcement banner (desktop)").fill("");
    await page.getByTestId("save-settings").click();
    await expect(page.getByText("Settings saved")).toBeVisible();
  });

  test("admin password sign-in lands on /admin and the header shows ADMIN @desktop", async ({ page }) => {
    await signIn(page, admin);
    await expect(page).toHaveURL(/\/admin$/);
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Admin dashboard" })).toBeVisible();
  });
});

test.describe("admin orders", () => {
  const admin = process.env.ADMIN_EMAIL ?? "admin@evera.test";

  /** Temporary orders in different states (deleted by the global teardown). */
  async function seedOrders() {
    const [zone] = await q<{ id: number; name: string }>(`select id, name from shipping_zone order by sort limit 1`);
    const tag = uid().toUpperCase();
    const mk = async (status: string, phone: string) => {
      const [o] = await q<{ id: number; number: string }>(
        `insert into "order" (number, email, phone, name, address_line, city, state, zone_id, zone_name, status, subtotal_kobo, total_kobo, payment_expires_at, paid_at)
         values ($1, $2, $3, 'E2E Shopper', '3 Akin Adesola St', 'Victoria Island', 'Lagos', $4, $5, $6, 2350000, 2700000, now() + interval '1 hour', case when $6 = 'pending_payment' then null else now() end)
         returning id, number`,
        [`EV-${tag.slice(0, 4)}-${status.slice(0, 4).toUpperCase()}`, testEmail("ord"), phone, zone.id, zone.name, status],
      );
      await q(`insert into order_item (order_id, name, size, unit_kobo, qty) values ($1, 'Daylight Veil SPF 50', '50 ml', 2350000, 1)`, [o.id]);
      await q(`insert into order_event (order_id, type, to_status, actor) values ($1, 'placed', 'pending_payment', 'e2e')`, [o.id]);
      return o;
    };
    return { confirmed: await mk("confirmed", "+2348091112222"), preparing: await mk("preparing", "+2348033334444"), pending: await mk("pending_payment", "+2348055556666") };
  }

  test("search by local phone, tabs, bulk update, timeline, ship needs tracking, cancel confirm, packing slip @desktop", async ({ page }) => {
    await noConsent(page);
    const o = await seedOrders();
    await signIn(page, admin);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByTestId("admin-sidebar").getByTestId("badge-toShip")).toBeVisible();

    // 0809… finds +234809…
    await page.goto("/admin/orders");
    await page.getByTestId("orders-search").fill("0809 111");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByTestId("order-row").filter({ hasText: o.confirmed.number })).toBeVisible();
    await expect(page.getByTestId("tab-to_ship")).toBeVisible();

    // Bulk: mark preparing
    await page.goto("/admin/orders?status=to_ship");
    await page.getByLabel(`Select ${o.confirmed.number}`).check();
    await page.getByRole("button", { name: "Mark preparing" }).click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByText(/1 order updated|orders updated/)).toBeVisible();

    // Shipping needs a tracking number; then it's on the timeline.
    await page.goto(`/admin/orders/${o.preparing.id}`);
    await page.getByTestId("status-select").selectOption("shipped");
    await page.getByTestId("status-submit").click();
    await expect(page.getByText(/Add the courier and tracking number/)).toBeVisible();
    await page.getByTestId("tracking-input").fill("GIG Logistics · GIG123456");
    await page.getByTestId("status-submit").click();
    await expect(page.getByText("Status updated")).toBeVisible();
    await expect(page.getByTestId("order-timeline")).toContainText("Courier: GIG Logistics");

    // Cancelling asks first.
    await page.goto(`/admin/orders/${o.pending.id}`);
    await page.getByTestId("status-select").selectOption("cancelled");
    await page.getByTestId("status-submit").click();
    await expect(page.getByRole("heading", { name: "Cancel this order?" })).toBeVisible();
    await page.getByRole("button", { name: "Keep it" }).click();
    const [still] = await q<{ status: string }>(`select status from "order" where id = $1`, [o.pending.id]);
    expect(still.status).toBe("pending_payment");

    // Packing slip has no prices and hides the sidebar when printed.
    await page.goto(`/admin/orders/${o.preparing.id}/slip`);
    await expect(page.getByTestId("packing-slip")).toContainText("Daylight Veil SPF 50");
    await expect(page.getByTestId("packing-slip")).not.toContainText("₦");
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("admin-sidebar")).toBeHidden();

    // CSV of the filtered list contains the order.
    const csv = await page.request.get(`/api/admin/orders.csv?q=${o.confirmed.number}`);
    expect(await csv.text()).toContain(o.confirmed.number);
  });
});
