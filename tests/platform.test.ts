import { createDecipheriv, createECDH, createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { reviewPrompts, runningLow } from "@/features/account/repository";
import { settlePayment } from "@/features/checkout/service";
import { csvCell, escapeLike, jsonLd } from "@/lib/csv";
import { b64urlToBytes, bytesToB64url, encryptPayload, isAllowedPushEndpoint } from "@/lib/push-crypto";
import { pushToAdmin } from "@/lib/push";
import { rateLimit } from "@/lib/rate-limit";
import { sniffImageType } from "@/lib/storage";
import { safeNext } from "@/lib/validation";
import { closeTestDb } from "./db";
import { cartLinesFor, checkoutInput, cleanup, makeProduct, makeUser, testEmail } from "./helpers";
import { createOrder } from "@/features/checkout/service";

const db = () => getDb();

afterAll(async () => {
  await cleanup();
  await closeTestDb();
});

describe("push alerts", () => {
  it("only accepts https endpoints on known push services (no SSRF)", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isAllowedPushEndpoint("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
    expect(isAllowedPushEndpoint("https://169.254.169.254/latest")).toBe(false);
    expect(isAllowedPushEndpoint("https://evil.example.com/fcm.googleapis.com")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.com/x")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com:8443/x")).toBe(false);
  });

  it("encrypts payloads the browser can decrypt (RFC 8291 aes128gcm round trip)", async () => {
    const ua = createECDH("prime256v1");
    ua.generateKeys();
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const body = await encryptPayload(new TextEncoder().encode('{"title":"Hi"}'), { p256dh: bytesToB64url(new Uint8Array(ua.getPublicKey())), auth: bytesToB64url(auth) });

    // Decrypt as a browser would.
    const salt = body.slice(0, 16);
    const idlen = body[20];
    const asPublic = body.slice(21, 21 + idlen);
    const cipher = body.slice(21 + idlen);
    const ecdh = ua.computeSecret(Buffer.from(asPublic));
    const hmac = (k: Uint8Array, d: Uint8Array) => new Uint8Array(createHmac("sha256", k).update(d).digest());
    const prkKey = hmac(auth, ecdh);
    const ikm = hmac(prkKey, Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), Buffer.from(asPublic), Buffer.from([1])]));
    const prk = hmac(salt, ikm);
    const cek = hmac(prk, Buffer.concat([Buffer.from("Content-Encoding: aes128gcm\0"), Buffer.from([1])])).slice(0, 16);
    const nonce = hmac(prk, Buffer.concat([Buffer.from("Content-Encoding: nonce\0"), Buffer.from([1])])).slice(0, 12);
    const d = createDecipheriv("aes-128-gcm", cek, nonce);
    d.setAuthTag(cipher.slice(-16));
    const plain = Buffer.concat([d.update(cipher.slice(0, -16)), d.final()]);
    expect(plain.subarray(0, -1).toString()).toBe('{"title":"Hi"}');
    expect(plain.at(-1)).toBe(2);
  });

  describe("delivery", () => {
    let adminId = "";
    let customerId = "";
    let createdAdmin = false;
    const admin = process.env.ADMIN_EMAIL!;
    beforeAll(async () => {
      // VAPID test keys (generated here, never real).
      const k = createECDH("prime256v1");
      k.generateKeys();
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = bytesToB64url(new Uint8Array(k.getPublicKey()));
      process.env.VAPID_PRIVATE_KEY = bytesToB64url(new Uint8Array(k.getPrivateKey()));
      process.env.VAPID_SUBJECT = "mailto:test@example.com";
      const ua = createECDH("prime256v1");
      ua.generateKeys();
      const keys = { p256dh: bytesToB64url(new Uint8Array(ua.getPublicKey())), auth: bytesToB64url(crypto.getRandomValues(new Uint8Array(16))) };
      const [existing] = await db().select().from(s.user).where(eq(s.user.email, admin));
      createdAdmin = !existing;
      adminId = existing?.id ?? (await makeUser(admin, "Admin")).id;
      customerId = (await makeUser(testEmail("pushcust"))).id;
      await db().delete(s.pushSubscription).where(eq(s.pushSubscription.userId, adminId));
      await db().insert(s.pushSubscription).values([
        { userId: adminId, endpoint: "https://fcm.googleapis.com/fcm/send/vitest-ok", ...keys },
        { userId: adminId, endpoint: "https://fcm.googleapis.com/fcm/send/vitest-gone", ...keys },
        { userId: customerId, endpoint: "https://fcm.googleapis.com/fcm/send/vitest-customer", ...keys },
      ]);
    });
    afterAll(async () => {
      await db().delete(s.pushSubscription).where(eq(s.pushSubscription.userId, adminId));
      if (createdAdmin) await db().delete(s.user).where(eq(s.user.id, adminId));
    });

    it("sends only to the admin's devices and drops expired subscriptions", async () => {
      const hits: string[] = [];
      const fakeFetch = (async (url: string, init: RequestInit) => {
        hits.push(url);
        expect(String((init.headers as Record<string, string>).Authorization)).toMatch(/^vapid t=/);
        return new Response(null, { status: url.endsWith("gone") ? 410 : 201 });
      }) as unknown as typeof fetch;
      const res = await pushToAdmin({ title: "New order", body: "x", url: "/admin" }, fakeFetch);
      expect(res.sent).toBe(1);
      expect(hits.some((h) => h.endsWith("vitest-customer"))).toBe(false);
      const left = await db().select().from(s.pushSubscription).where(eq(s.pushSubscription.userId, adminId));
      expect(left.map((l) => l.endpoint)).toEqual(["https://fcm.googleapis.com/fcm/send/vitest-ok"]);
    });
  });

  it("base64url helpers round-trip", () => {
    const bytes = crypto.getRandomValues(new Uint8Array(33));
    expect(b64urlToBytes(bytesToB64url(bytes))).toEqual(bytes);
  });
});

describe("uploads", () => {
  it("recognises real images by their bytes, never by name", () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("jpeg");
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe("png");
    expect(sniffImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
    expect(sniffImageType(new TextEncoder().encode("\0\0\0\x1cftypavif"))).toBe("avif");
    expect(sniffImageType(new TextEncoder().encode("<?php echo 'hi'; ?>"))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("GIF89a........"))).toBeNull();
  });
});

describe("output safety", () => {
  it("neutralises spreadsheet formulas in CSV cells", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+234803")).toBe("'+234803");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("Ada, Lagos")).toBe('"Ada, Lagos"');
  });
  it("escapes LIKE wildcards and </script> in JSON-LD", () => {
    expect(escapeLike("50%_off")).toBe("50\\%\\_off");
    expect(jsonLd({ a: "</script><script>" })).not.toContain("</script>");
  });
  it("blocks open redirects", () => {
    expect(safeNext("/account/orders")).toBe("/account/orders");
    expect(safeNext("//evil.com")).toBe("/account");
    expect(safeNext("https://evil.com")).toBe("/account");
    expect(safeNext("/\\evil.com")).toBe("/account");
    expect(safeNext("/ok\r\nSet-Cookie: x")).toBe("/account");
  });
});

describe("rate limits", () => {
  it("allows up to the limit in a window, then refuses", async () => {
    const key = `vitest-rl-${Date.now()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit(key, 3, 60));
    expect(results).toEqual([true, true, true, false]);
    await db().delete(s.throttle).where(eq(s.throttle.key, key));
  });
});

describe("customer dashboard data", () => {
  it("shows running-low and review prompts for the customer's own (incl. guest) orders only", async () => {
    const email = testEmail("dash");
    const me = await makeUser(email);
    const other = testEmail("other");
    const { product, variant } = await makeProduct({ stock: 10, daysSupply: 7 });

    // A guest order placed with my email, paid 10 days ago and delivered.
    const { lines } = await cartLinesFor([{ variantId: variant.id, qty: 1 }]);
    const mine = await createOrder(await checkoutInput(lines, email));
    await settlePayment(mine.reference, { status: "success", reference: mine.reference, amount: mine.order.totalKobo, currency: "NGN" });
    await db().update(s.order).set({ paidAt: new Date(Date.now() - 10 * 86_400_000), status: "delivered" }).where(eq(s.order.id, mine.order.id));

    // Someone else's order of the same product.
    const { lines: l2 } = await cartLinesFor([{ variantId: variant.id, qty: 1 }]);
    const theirs = await createOrder(await checkoutInput(l2, other));
    await settlePayment(theirs.reference, { status: "success", reference: theirs.reference, amount: theirs.order.totalKobo, currency: "NGN" });

    const low = await runningLow(me.id, email);
    expect(low.map((r) => r.product_id)).toContain(product.id);
    const prompts = await reviewPrompts(me.id, email);
    expect(prompts.map((r) => r.product_id)).toContain(product.id);

    const stranger = await makeUser(testEmail("stranger"));
    expect((await runningLow(stranger.id, stranger.email)).map((r) => r.product_id)).not.toContain(product.id);
    expect((await reviewPrompts(stranger.id, stranger.email)).map((r) => r.product_id)).not.toContain(product.id);
  });
});
