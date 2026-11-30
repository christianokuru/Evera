# Evéra · Architecture

Evéra is a luxury skincare e-commerce site (portfolio project).
Tagline: *Your skin's quiet luxury.*

This file is the agreed plan. Change it only when the owner approves.

---

## 1. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router) + TypeScript + React 19 |
| Hosting | Cloudflare Workers via OpenNext (`@opennextjs/cloudflare`) |
| Database | Neon Postgres, reached through Cloudflare Hyperdrive |
| ORM | Drizzle (`drizzle-orm`, `drizzle-kit`) |
| Auth | Better Auth (email/password + Google), roles `customer` / `admin` |
| File storage | Cloudflare R2 (product images) |
| Page cache | OpenNext incremental cache in R2 |
| UI | Tailwind CSS v4, shadcn/ui (Base UI), lucide-react, Lenis smooth scroll |
| Validation | Zod |
| Payments | Paystack (NGN, test mode) |
| Email | Resend |

---

## 2. System overview

```
Browser (customer / admin)
        │  HTTPS
        ▼
Cloudflare Worker ── Next.js app (pages, server actions, API routes)
   │            │             │              │            │
   ▼            ▼             ▼              ▼            ▼
Hyperdrive    R2 bucket     R2 bucket      Paystack     Resend
   │          (images)      (page cache)   (payments)   (email)
   ▼
 Neon Postgres
```

One deployable app (a **modular monolith**) with **three layers** inside it.

---

## 3. Three-tier layering

| Tier | Job | Lives in |
|---|---|---|
| 1. Presentation | Pages and UI; no business rules, no database access | `src/app/`, `src/components/`, `features/*/components/` |
| 2. Business logic | Rules: pricing, stock, checkout, permissions | `features/*/service.ts` |
| 3. Data | Database reads and writes only | `features/*/repository.ts`, `src/db/` |

**Rules**
- Pages and components never import Drizzle or `src/db`. They call actions or services.
- `actions.ts` (server actions) validate input with Zod, check the session, then call the service.
- Services hold the rules and call repositories. Services never render UI.
- Repositories are the only code that touches Drizzle.
- All server-only modules import `server-only`.

---

## 4. Folder structure

```
src/
  app/
    (shop)/            home, shop, product/[slug], cart, checkout, account
    (auth)/            sign-in, sign-up, reset-password
    admin/             dashboard, products, orders, customers
    api/
      auth/[...all]/   Better Auth handler
      webhooks/paystack/
  features/
    catalogue/         products, categories, skin concerns
    cart/
    checkout/          orders, Paystack
    reviews/
    wishlist/
    quiz/              "find my routine"
    auth/              session helpers, requireUser, requireAdmin
  db/
    schema/            Drizzle tables
    index.ts           getDb() (see section 6)
  lib/                 money, dates, email, storage, env
  components/
    ui/                shadcn components
```

Each feature folder:

```
features/<name>/
  actions.ts       server actions (entry point from UI)
  service.ts       business rules
  repository.ts    database queries
  schema.ts        Zod input schemas
  components/      UI used only by this feature
```

---

## 5. Data model (main tables)

- `user`, `session`, `account`, `verification`: managed by Better Auth; `user.role` is `customer` or `admin`
- `product`: name, slug, description, ingredients, how-to-use, size, price (kobo), stock, status (active/hidden)
- `category`, `skin_concern`, plus link tables to `product`
- `product_image`: R2 key, alt text, sort order
- `cart`, `cart_item`: guest carts keyed by a cookie; merged into the user's cart on sign-in
- `order`, `order_item`: snapshot of name and unit price at purchase time
- `payment`: Paystack reference, amount, status
- `review`, `wishlist_item`, `address`

---

## 6. How the app talks to Neon from Cloudflare

```
Worker (per request) ──► Hyperdrive (Cloudflare edge) ──► Neon Postgres
        pg client          pooled, warm connections        dev or main branch
```

1. **Hyperdrive** is a Cloudflare service that sits between the Worker and Neon.
   It keeps a pool of open connections to Neon close to the database, so each
   request skips the slow connect/TLS/auth handshake.
2. The Worker gets a `HYPERDRIVE` binding (set in `wrangler.jsonc`). Its
   `connectionString` points at Hyperdrive, not directly at Neon. The real
   Neon URL is stored only inside the Hyperdrive config in Cloudflare.
3. The app uses the standard Postgres driver (`pg`) with Drizzle's
   `node-postgres` adapter. This supports full **transactions**, which
   checkout needs (create order + reduce stock together).
4. A Worker cannot reuse a connection across requests, so `getDb()` creates a
   client **per request**, cached for that request with React `cache()`:

   ```ts
   // src/db/index.ts (sketch)
   import "server-only";
   import { cache } from "react";
   import { getCloudflareContext } from "@opennextjs/cloudflare";
   import { drizzle } from "drizzle-orm/node-postgres";
   import { Pool } from "pg";
   import * as schema from "./schema";

   export const getDb = cache(() => {
     const { env } = getCloudflareContext();
     const pool = new Pool({
       connectionString: env.HYPERDRIVE.connectionString,
       maxUses: 1, // never reuse a connection across requests
     });
     return drizzle({ client: pool, schema });
   });
   ```

5. **Local development:** `wrangler.jsonc` sets Hyperdrive's
   `localConnectionString` to the **Neon dev branch**, so `npm run dev` and
   `npm run preview` talk straight to dev. Live traffic uses the **main**
   branch through Hyperdrive.
6. **Migrations** (`drizzle-kit`) run from a developer machine or CI directly
   against Neon (not through the Worker), dev branch first.

---

## 7. Core rules

- **Money:** integers in **kobo** (₦1 = 100 kobo), NGN only. Format only for display.
- **Dates:** stored in UTC, shown in `Africa/Lagos`.
- **Pricing:** the server computes every price and total. The client sends only ids and quantities.
- **Validation:** Zod on every action, route and webhook input.
- **Admin:** `requireAdmin()` at the top of every admin page, action and route; non-admins get 404.
- **Customer data:** every customer query is filtered by the signed-in user's id in SQL.
- **Secrets:** stored as Cloudflare secrets / `.dev.vars` locally; never committed.

---

## 8. Checkout flow

1. Customer clicks **Pay**. Server re-reads prices and stock, creates a `pending` order in a transaction.
2. Server initialises a Paystack transaction and redirects to Paystack.
3. Paystack calls `POST /api/webhooks/paystack`. Server verifies the signature.
4. In a transaction: order → `paid`, stock reduced, payment saved. Then Resend sends the confirmation email.
5. The "thank you" page only reads the order status; it never marks anything as paid.
   Webhooks are idempotent (same Paystack reference processed once).

---

## 9. Caching and performance

- Catalogue reads (product, category, home sections) use `"use cache"` + `cacheTag`; admin edits call `revalidateTag`.
- Cart, account, checkout and admin are dynamic (never cached), wrapped in `<Suspense>`.
- OpenNext incremental cache is stored in R2.
- Product images are served from R2 at fixed sizes.

---

## 10. Environments

| Environment | Database | Where |
|---|---|---|
| Local dev / tests | Neon **dev** branch | `npm run dev`, `npm run preview` |
| Production | Neon **main** branch | Cloudflare Worker `evera` |

Tests and scripts never run against the main branch.

---

## 11. Definition of done (every push)

`npm run typecheck && npm run lint` pass and `npx opennextjs-cloudflare build` succeeds.
Commit and push to `main`.
