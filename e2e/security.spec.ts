import { expect, test } from "@playwright/test";
import { noConsent } from "./utils";

test.describe("security probes", () => {
  test("payment webhook without a valid signature is refused", async ({ request }) => {
    const res = await request.post("/api/webhooks/paystack", { data: { event: "charge.success", data: { reference: "X" } } });
    expect(res.status()).toBe(401);
    const forged = await request.post("/api/webhooks/paystack", { headers: { "x-paystack-signature": "deadbeef" }, data: { event: "charge.success" } });
    expect(forged.status()).toBe(401);
  });

  test("cron endpoint needs the secret", async ({ request }) => {
    expect((await request.post("/api/cron/daily")).status()).toBe(401);
    expect((await request.post("/api/cron/daily", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
  });

  test("admin is a 404 for guests (pages and APIs)", async ({ page, request }) => {
    await noConsent(page);
    await page.goto("/admin");
    await expect(page.getByText("This page has")).toBeVisible();
    await expect(page.getByTestId("admin-sidebar")).toHaveCount(0);
    for (const path of ["/api/admin/orders.csv", "/api/admin/subscribers.csv"]) expect((await request.get(path)).status()).toBe(404);
    expect((await request.post("/api/admin/upload")).status()).toBe(404);
    expect((await request.put("/api/admin/push")).status()).toBe(404);
  });

  test("account data export needs a session", async ({ request }) => {
    expect((await request.get("/account/export")).status()).toBe(401);
  });

  test("post sign-in redirect ignores external next URLs", async ({ request }) => {
    const res = await request.get("/auth/after?next=https://evil.example.com", { maxRedirects: 0 });
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.headers().location ?? "").not.toContain("evil.example.com");
  });

  test("security headers are set", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("unknown products are not indexed", async ({ page }) => {
    await page.goto("/product/does-not-exist");
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
});
