# Evéra · Architecture

Evéra is a luxury skincare e-commerce site (portfolio project). Tagline: *Your skin's quiet luxury.*
This file is the agreed plan and describes what is built. Change it only when the owner approves.

---

## 1. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components + Partial Prefetching) + TypeScript + React 19 |
| Hosting | Cloudflare Workers via OpenNext (`@opennextjs/cloudflare`), custom entry `worker.ts` |
| Database | Neon Postgres, reached through Cloudflare Hyperdrive with `pg` |
| ORM | Drizzle (`drizzle-orm`, `drizzle-kit`), snake_case columns |
| Auth | Better Auth (email/password with required verification, optional Google); single admin = `ADMIN_EMAIL` |
| Files | Cloudflare R2 (`IMAGES_BUCKET`), validated + re-encoded with the Cloudflare Images binding |
| Page cache | OpenNext R2 incremental cache + D1 tag cache |
| UI | Tailwind CSS v4, shadcn button (Base UI), native `<dialog>`, lucide-react, Lenis |
| Validation | Zod on every action, route and webhook |
| Payments | Paystack (NGN only) via `fetch` |
| Email | Resend via `fetch` (logged to console without a key) |
| Alerts | Web Push with WebCrypto (VAPID + aes128gcm), admin devices only |
| Jobs | Cloudflare Cron Trigger → `/api/cron/daily` |
| Tests | Vitest (integration, Neon dev branch) + Playwright (mobile first) |

---

## 2. System overview

```
Browser (customer / admin, service worker for offline + alerts)
        │  HTTPS
        ▼
Cloudflare Worker `evera` (worker.ts → OpenNext → Next.js)
   ├─ Hyperdrive ──► Neon Postgres (main; dev branch locally and in tests)
   ├─ R2 evera-images (uploads) · R2 evera-cache (pages) · D1 evera-tag-cache (tags) · Images binding
   ├─ Paystack (initialize, verify) ◄── webhook /api/webhooks/paystack
   ├─ Resend (emails) · Push services (FCM / Mozilla / Apple / Windows)
   └─ Cron 06:15 UTC (07:15 Lagos) → daily jobs
```

One deployable app (a **modular monolith**) with **three layers** inside each feature.

---

## 3. Three-tier layering

| Tier | Job | Lives in |
|---|---|---|
| 1. Presentation | Pages and UI; no business rules, no Drizzle | `src/app/`, `src/components/`, `src/features/*/components/` |
| 2. Business logic | Pricing, stock, checkout, settlement, permissions | `src/features/*/service.ts`, `pricing.ts`, `quiz.ts`, `cron.ts`, `actions.ts` (validate + call services) |
| 3. Data | Database reads and writes | `src/features/*/repository.ts`, `src/db/` |

Rules: pages never import Drizzle; actions validate with Zod and check the session; only repositories (plus the small infrastructure helpers `lib/rate-limit.ts` and `lib/push.ts`, which own their own tables) touch Drizzle; every server module imports `server-only`; `"use server"` files export only actions.

---

## 4. Folder structure

```
worker.ts                 custom Worker entry (fetch + scheduled)
src/
  app/
    (shop)/               home, shop, category, concerns, product, rituals, cart, checkout(+complete),
                          track, quiz(+results), journal, info pages, account/*
    (auth)/               sign-in, sign-up, forgot-password, reset-password
    admin/                dashboard, orders(+detail, slip), products(+edit), categories, rituals, coupons,
                          reviews, customers(+profile), abandoned, shipping, subscribers, settings
    api/                  auth, webhooks/paystack, cron/daily, health, admin/{upload,push,orders.csv,subscribers.csv}
    media/[...key]        serves R2 uploads
    auth/after            post sign-in hop (admin → /admin, customers → safe `next`)
    sitemap, robots, manifest, icons, opengraph-image, not-found, error, offline
  features/
    catalogue/            cached reads, filters, product/bundle UI
    cart/                 guest-first cart (httpOnly cookie), add/update
    checkout/             pricing (quote), orders, Paystack settlement, actions, UI
    account/              orders, rewards, favourites, addresses, privacy (export/delete)
    reviews/              verified-buyer reviews (moderated)
    growth/               newsletter, back-in-stock, quiz, daily cron jobs
    admin/                dashboard data, admin actions, admin UI
    auth/                 Better Auth instance, session helpers, forms
  db/schema/              auth.ts (Better Auth) + store.ts
  lib/                    money, format, csv, crypto, email, paystack, push, storage, rate-limit, site, skin, validation
  content/                journal articles, FAQ
drizzle/                  migrations
scripts/                  seed.ts, pg-ws-bridge.mjs + bridge-run.mjs (cloud sandbox only)
tests/ · e2e/             Vitest · Playwright
```

---

## 5. Data model (main tables)

- Better Auth: `user`, `session`, `account`, `verification`, `rate_limit`
- Customers: `profile` (phone, marketing opt-in, skin type/concerns), `address`
- Catalogue: `category`, `concern`, `product` (tagline, ingredients, how-to-use, skin types, ritual step, days of supply), `product_variant` (price kobo, compare-at, stock ≥ 0), `product_image`, `product_concern`, `product_pairing`, `bundle` + `bundle_item` (rituals)
- Delivery: `shipping_zone` (fee, free-over, ETA)
- Cart: `cart` (cookie token, reminders sent ≤ 2), `cart_item` (variant XOR bundle, qty 1–10)
- Orders: `order` (unguessable number `EV-XXXX-XXXX`, status, kobo totals, NGN only), `order_item` (name/price snapshot), `order_reservation` (stock held per variant), `order_event` (timeline), `payment` (our reference, verified amount, flags)
- Codes: `coupon` (welcome/manual/influencer/referral/personal), `coupon_redemption` (once per email), `referral_code`, `referral_reward` (once per friend)
- Engagement: `review`, `favourite`, `subscriber`, `stock_alert`, `quiz_result`, `push_subscription`, `reminder_log`
- Settings & limits: `store_settings` (singleton), `throttle`

DB check constraints guard money ≥ 0, prices > 0, stock ≥ 0, quantities, statuses and NGN.

---

## 6. How the app talks to Neon from Cloudflare

```
Worker request ──► Hyperdrive (pooled, near Neon) ──► Neon Postgres (main)
   pg client                                          dev branch locally
```

1. The Worker has a `HYPERDRIVE` binding; its `connectionString` points at Hyperdrive. The real Neon URL lives only in the Hyperdrive config.
2. `pg` + Drizzle `node-postgres` gives real transactions and `SELECT … FOR UPDATE` (checkout and settlement need them).
3. Workers forbid sharing sockets between requests, so `getDb()` keeps **one client per request**, keyed by the request's `ExecutionContext` in a `WeakMap` (`maxUses: 1`). Better Auth is created per request the same way.

   ```ts
   const perRequest = new WeakMap<object, Database>();
   export function getDb() {
     const { env, ctx } = getCloudflareContext();
     let db = perRequest.get(ctx);
     if (!db) perRequest.set(ctx, (db = createDb(env.HYPERDRIVE.connectionString)));
     return db;
   }
   ```
4. Anything that reads the database runs at request time (`await connection()`, `await params`/`searchParams`, or a session read first), never during `next build`.
5. Local dev and `npm run preview`: Hyperdrive's `localConnectionString` is the **dev** branch. Migrations run with drizzle-kit directly against Neon (dev first, then main).

---

## 7. Security model

- **Server owns money.** Clients send ids + quantities only; prices, discounts, delivery and totals come from `quote()` in kobo.
- **Checkout transaction:** quote → atomic stock reservation (`UPDATE … WHERE stock >= qty`, ids sorted to avoid deadlocks) → coupon use (atomic, max uses) → order + items + reservations + payment + event. 60-minute payment window; expiry returns stock and the coupon (on checkout and daily).
- **Payment settlement:** never trust the redirect. Verify server-to-server by our reference; lock order then payment; paid only if status, NGN and the exact amount match; idempotent; late payments re-reserve stock or get flagged; duplicate/mismatched payments are recorded, flagged, emailed and pushed to the admin.
- **Webhook:** HMAC-SHA512 of the raw body with the secret key (WebCrypto), constant-time compare, then re-verify.
- **Auth:** email verification required; passwords 8–128; sessions revoked on reset/change; Better Auth DB rate limits; safe `next` (no open redirects).
- **Admin:** `requireAdmin()` on every admin page, action and route; everyone else gets a 404 (pages show not-found + `noindex`, APIs return 404).
- **Customers:** every query is scoped in SQL to the signed-in user's id or verified email; guest tracking needs order number + email and is rate limited.
- **Rate limits** (Postgres fixed window): cart, quote, checkout, retry pay, track, reviews, newsletter, quiz, stock alerts, uploads, profile, export, delete.
- **Uploads:** admin only; file type sniffed from bytes; Images binding checks size ≥ 400px and re-encodes to WebP (drops EXIF/GPS); random keys; ≤ 4 MB.
- **Push:** only the verified admin's devices; endpoints must be https on known push services (no SSRF); 404/410 subscriptions dropped; the service worker only opens same-origin URLs.
- **Output safety:** LIKE wildcards escaped, JSON-LD `<` escaped, CSV formula injection neutralised.
- **Headers:** CSP (frame-ancestors none, object-src none), HSTS + upgrade-insecure-requests on https, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, no `x-powered-by`.
- **Privacy (NDPA/GDPR):** marketing toggle, JSON data export, account deletion with password (orders kept with `user_id` null; admin can't be deleted).

---

## 8. Checkout flow

1. Bag (cookie cart) → `/checkout`: email first (saved for the abandoned-bag reminder), phone, delivery area, address, optional gift note, code. Totals are live from the server.
2. `placeOrder` → `createOrder` (one transaction, §7) → `startPayment` → redirect to Paystack. If payment can't start, the order is cancelled, stock returned, the bag kept.
3. Paystack webhook and `/checkout/complete?reference=` both call `settlePayment` (idempotent). The complete page only shows paid after verification, then clears the bag.
4. After commit: confirmation email, admin email + push, referral reward if any.
5. Admin moves the order: Confirmed → Preparing → Shipped (courier + tracking required) → Delivered; cancel/refund ask for confirmation, return stock before shipping, and email the customer. Every change is on the order timeline.

---

## 9. Caching and performance

- Catalogue reads use `"use cache"` + `cacheTag("catalogue")`. Cards and product pages (which carry stock) use `cacheLife("minutes")`; categories, concerns and zones `days`. Bag and checkout always read live stock.
- Admin edits call `updateTag("catalogue")` (read-your-writes); settings use the `settings` tag.
- Cache data is stored in R2; tags in D1. `npm run deploy`/`preview` populate them.
- Static shell (header/footer) + streamed dynamic parts in `<Suspense>`; images via `next/image` (Cloudflare Images), AVIF/WebP, priority hero.

---

## 10. SEO

Per-page metadata + canonical URLs, Open Graph/Twitter image, `metadataBase`; JSON-LD for Organization, WebSite (SearchAction), Product (offers, availability, ratings/reviews), BreadcrumbList, Article, FAQPage; `sitemap.xml` (products, categories, concerns, rituals, articles, info pages); `robots.txt` (blocks admin, account, checkout, cart, api); unknown slugs render not-found with `noindex`; four journal guides targeting Nigerian searches; one H1 per page; descriptive alt text.

---

## 11. Environments

| Environment | Database | Where |
|---|---|---|
| Local dev, preview, tests | Neon **dev** branch | `npm run dev`, `npm run preview`, `npm test`, `npm run test:e2e` |
| Production | Neon **main** branch (through Hyperdrive) | Cloudflare Worker `evera` |

Tests refuse to run without `TEST_DATABASE_URL` or against `LIVE_DATABASE_URL`.

---

## 12. Tests

- **Vitest** (real dev DB): concurrent checkouts never oversell; expiry returns stock; idempotent settlement + timeline; amount and currency mismatch flagged; failed payment; late payment accepted/flagged; duplicate payment; coupon once per email; welcome first order only; referral (no self, one reward); push allowlist, admin-only delivery, expired subscriptions dropped, RFC 8291 round trip; upload sniffing; CSV/LIKE/JSON-LD escaping; open redirects; rate limit; running-low and review prompts scoped to the customer.
- **Playwright** (390px first): browse → product → bag → checkout validation → codes → graceful payment failure with stock returned; rituals; back-in-stock; search/empty states; mobile menu; quiz; newsletter; track; consent gating; sign-up + email verification; account (rewards, favourites, verified-buyer reviews, address, marketing, export, delete); password reset; admin (coupon, inline stock, fake upload rejected, CSV, settings + banner + WhatsApp, phone search, bulk update, tracking-required shipping, cancel confirm, packing slip print); security probes. Storefront and security suites also pass on the Workers runtime (`npm run preview`).

---

## 13. Definition of done (every push)

`npm run typecheck && npm run lint` pass, `npx opennextjs-cloudflare build` succeeds, tests pass for the area changed. Commit and push to `main`.
