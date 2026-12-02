# Evéra

Luxury skincare for melanin-rich skin, Lagos. *Your skin's quiet luxury.*

Next.js 16 on **Cloudflare Workers** (OpenNext) · Neon Postgres via **Hyperdrive** · Drizzle · Better Auth · R2 · Paystack (NGN) · Resend · Tailwind v4.
How it's built: [ARCHITECTURE.md](./ARCHITECTURE.md). Working rules for Claude: [CLAUDE.md](./CLAUDE.md).

## Setup

```bash
npm install
cp .env.example .env.local      # fill in (Neon DEV branch URLs)
npm run db:migrate              # create tables on the dev branch
npm run seed                    # catalogue, rituals, delivery areas, WELCOME10
npm run dev                     # http://localhost:3000
```

Without `PAYSTACK_SECRET_KEY`, checkout shows a friendly "payment isn't switched on" message and returns the stock.
Without `RESEND_API_KEY`, emails (and verification links) are printed in the terminal.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Next.js dev server (bindings via `wrangler`, DB = dev branch) |
| `npm run preview` | Build and run in the real Workers runtime locally (fills the local page cache) |
| `npm run deploy` | Build and deploy to Cloudflare |
| `npm run typecheck` / `npm run lint` | Must pass before every push |
| `npm test` | Vitest integration tests on the Neon **dev** branch (`TEST_DATABASE_URL`) |
| `npm run test:e2e` | Playwright (mobile first) against a running `dev` or `preview` |
| Payment E2E | Start the app with `PAYSTACK_API_BASE=http://localhost:4010 PAYSTACK_SECRET_KEY=sk_test_fake npm run dev`, then `E2E_FAKE_PAYSTACK=1 npm run test:e2e -- e2e/payment.spec.ts` (a fake Paystack in `e2e/fake-paystack.ts`; dev only) |
| `npm run db:generate` / `db:migrate` | Drizzle migrations |
| `npm run seed` | Seed the dev branch (refuses the live DB) |
| `npm run cf-typegen` | Regenerate binding types after editing `wrangler.jsonc` |

## Cloudflare resources (`wrangler.jsonc`)

| Binding | Resource | Purpose |
|---|---|---|
| `HYPERDRIVE` | Hyperdrive `evera-db` → Neon **main** (query caching **off**) | Database |
| `IMAGES_BUCKET` | R2 `evera-images` | Uploaded product photos (`/media/…`) |
| `NEXT_INC_CACHE_R2_BUCKET` | R2 `evera-cache` | Page/data cache |
| `NEXT_TAG_CACHE_D1` | D1 `evera-tag-cache` | Cache tags (`revalidateTag`) |
| `IMAGES` | Cloudflare Images | Upload validation + WebP, `next/image` |
| `WORKER_SELF_REFERENCE` | this Worker | OpenNext cache |
| Cron `15 6 * * *` | `worker.ts` → `/api/cron/daily` | Daily jobs (07:15 Lagos) |

## Deploy

1. Migrations on live, once per new migration: `DATABASE_URL="<Neon main URL>" npx drizzle-kit migrate`
2. Secrets (once): `npx wrangler secret put NAME` for `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ADMIN_EMAIL`, `CRON_SECRET`, `PAYSTACK_SECRET_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
3. Build-time values in `.env.production` (or the shell) on the machine you deploy from: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, optional `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_CLARITY_ID`, `NEXT_PUBLIC_CF_BEACON_TOKEN`, `NEXT_PUBLIC_MEDIA_URL`.
4. `wrangler login`, then `npm run deploy`. Always use `npm run deploy`: it runs `scripts/patch-open-next.mjs` between build and deploy (see "Cloudflare must-knows").
5. Check `https://<site>/api/health` → `{"ok":true,"database":"up"}`.

## Cloudflare must-knows

- **Hyperdrive query caching must stay OFF** (dashboard: Storage & Databases → Hyperdrive → `evera-db` → Settings → Caching off, or `npx wrangler hyperdrive update <id> --caching-disabled`). With it on, database reads can be up to a minute stale: bags lose newly added items, stock and orders look out of date, sign-out lags. The catalogue is already cached safely by the app.
- **Keep the `no_handle_cross_request_promise_resolution` compatibility flag** in `wrangler.jsonc` and deploy with `npm run deploy`. Together with `scripts/patch-open-next.mjs` they stop Next.js from sharing in-progress page data between visitors, which on Workers made product pages randomly show the error screen. The patch script stops the deploy with a clear message if a Next.js upgrade changes that code.
- Right after a deploy, the first visits build and cache each page; a rare one-off error then is possible. Re-test the live site a few minutes after deploying.

## Go-live checklist

- [ ] Hyperdrive `evera-db` query caching is **off** (see above)

- [ ] Paystack **live** key set; webhook URL `https://<site>/api/webhooks/paystack` saved in Paystack
- [ ] Place a real ₦ order on a hidden test product, then refund it
- [ ] Resend domain verified; `EMAIL_FROM` uses it
- [ ] Admin signs up with `ADMIN_EMAIL` on the live site and verifies the email
- [ ] Admin → Settings: WhatsApp number and banner
- [ ] Admin → Order alerts: turn on and send a test (laptop Chrome/Edge, Android Chrome; iPhone only from the Home Screen icon)
- [ ] Replace placeholder contact details in `src/lib/site.ts` (email, Instagram) and the policy pages if needed
- [ ] Custom domain on Cloudflare; update `NEXT_PUBLIC_APP_URL` / `BETTER_AUTH_URL` and redeploy
- [ ] Google Search Console: submit `/sitemap.xml`

## Working in a Claude Code cloud sandbox

The sandbox blocks raw Postgres (port 5432). `scripts/pg-ws-bridge.mjs` tunnels Postgres over a WebSocket (port 443):

```bash
node --env-file=.env.local scripts/pg-ws-bridge.mjs &                      # localhost:5433 → Neon dev
node --env-file=.env.local scripts/bridge-run.mjs npm run dev              # any command, DB URLs → bridge
```

Deploys can't complete from the sandbox; deploy from your computer.

Photos: Unsplash License (free). Made with love by [Kylva](https://kylva.com).
