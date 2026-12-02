@AGENTS.md

# Evéra · working rules

Read `ARCHITECTURE.md` (the approved architecture) and `README.md` (setup, deploy, go-live) first.

## Owner
- Short answers in plain English, no jargon.
- Questions get answers only. Never code or change anything unless asked.
- Always commit and push to `main`. Deploys only with the owner's explicit "yes, deploy" (the owner deploys from their computer).
- Work only in this repository.

## Must
- Three tiers: pages/components → `features/*/actions|service` → `features/*/repository` (only repositories touch Drizzle). `server-only` on server modules; no stray exports from `"use server"` files.
- `getDb()` is per request (WeakMap on the Worker `ctx`). Never cache DB clients at module level. Anything touching the DB must run at request time (`await connection()` / params / session first), never during `next build`.
- Money in **kobo** integers, **NGN only**. Dates shown in `Africa/Lagos`.
- Server computes all prices; clients send ids + quantities. Zod on every input.
- `requireAdmin()` in every admin page, action and route (404 otherwise). Customer queries scoped by session user/verified email in SQL.
- `"use cache"` + `cacheTag("catalogue")` for catalogue reads; dynamic reads inside `<Suspense>`; admin edits call `updateTag`.
- Buttons are pills; use `useConfirm()` (never `window.confirm()`), `toast` / `toastResult`.
- Design: Cormorant Garamond (display) + Jost (text); espresso/ivory/cream/blush/taupe, gold only as an accent. Typography leads.
- Before every push: `npm run typecheck && npm run lint` and `npx opennextjs-cloudflare build` pass.
- Tests and local work use the Neon **dev** branch only (`TEST_DATABASE_URL`). Never run tests, seeds or scripts against the live **main** branch.
- Test in the Workers runtime with `npm run preview` (not plain `wrangler dev`, which skips filling the local cache and every page fails).
- Never commit `.env*` (except `.env.example`), `.dev.vars`, secrets or personal emails.
- After `wrangler.jsonc` changes: `npm run cf-typegen`.

## Lessons (keep)
- The bag lives in the browser (`features/cart/components/bag-store.ts`) and saves through `/api/bag`, never Server Actions + `refresh()` (they queue behind each other and rebuild the whole page).
- Next 16 keeps the previous page mounted but hidden: tests target `:visible` elements.
- Above-the-fold images: `loading="eager" fetchPriority="high"` (`priority` is deprecated in Next 16).
- Route handlers use `revalidateTag(tag, { expire: 0 })`; `updateTag` only works in Server Actions.
- R2 `put` needs a body of known length: buffer Images-binding output first.
- Money inputs: `step={1}` (a `min`/`step` pair like 1/100 makes ₦15,000 "invalid").
- Paystack adds `?trxref=…&reference=…` to the callback URL itself; retries always need a fresh reference.
- Hyperdrive query caching must stay OFF on `evera-db` (stale bag/stock/session reads otherwise).
- Live Workers (compat date ≥ 2026-11) drop promises shared between requests, and Next 16 shares in-progress `"use cache"` fills across requests: a cancelled prefetch could break another visitor's page. Fixed by the `no_handle_cross_request_promise_resolution` flag plus `scripts/patch-open-next.mjs` (runs in `npm run deploy` / `preview`; fails loudly if Next changes). Deploy with `npm run deploy`, never `opennextjs-cloudflare deploy` alone.
