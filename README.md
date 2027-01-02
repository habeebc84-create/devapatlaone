# DevapatlaOne — quick-commerce storefront

An original Blinkit-**style** quick-commerce website for Devapatla: dense grocery
catalogue, location-based ETA, live search, cart with coupons, Cash on
Delivery checkout, order tracking, wishlist, reorder, **Google sign-in for admin
(one email only) and riders (access granted by admin)**, and an optional
Postgres/OpenSearch/Valkey/PostGIS backend stack with honest fallbacks.

> **Original branding:** product names, prices and data are original. No other
> brand's logo, assets, product photos, copy or private APIs are used.
> Payment is Cash on Delivery only for now. Cart/wishlist/addresses are kept
> per customer in the browser; orders also post to the API when configured.

> **GitHub snapshot note:** the first GitHub push is a text-only snapshot, so
> binary files (product/category/banner photos in `assets/`, PNG icons/OG
> image, guide PDF) are **pending manual upload** from the full project zip.
> Meanwhile the site loads the same sample photos from the Pexels CDN via
> `photo-fallback.js` (local files are preferred automatically once uploaded),
> and the website guide is available as `docs/DevapatlaOne-Website-Guide.html`.
> The full local version already has all photos in `assets/`.

## Stack and why

Static **HTML + CSS + vanilla JS** storefront (no build step) plus small
Node serverless API routes for email-OTP login. Chosen because it opens fast
on cold load (small files, no framework bundle; product/category/banner
photos are local sample photos from Pexels in `assets/` — see
`docs/IMAGE-CREDITS.md`), is trivially repo-ready (index at root), and
deploys free to Vercel (static + `api/` functions). The trade-off:
catalogue/cart logic still runs client-side, so a real launch needs the
backend described below (server-side prices, payments webhook) before
taking real orders.

### Open source used for mail + OTP login (verified on npm/GitHub, 31 Dec 2026)
- **Nodemailer 11.4.1** — MIT-0 — https://github.com/nodemailer/nodemailer —
  sends the OTP email over SMTP (Node >= 20). It only sends; real delivery
  needs SMTP credentials in server env vars (see below).
- **pg (node-postgres) 8.23.1** — MIT — https://github.com/brianc/node-postgres —
  optional durable storage for OTP challenges/users when `DATABASE_URL` is
  set (e.g. Neon Postgres free tier).
- **Better Auth 1.7.32** (MIT, https://github.com/better-auth/better-auth)
  was evaluated and **not used**: its email-OTP plugin needs a framework +
  database-adapter setup that is heavier than this static site needs. The
  OTP rules (hashing, expiry, attempts, rate limits, signed session cookie)
  are implemented directly in `lib/auth.js` using Node's built-in crypto.
  No GitHub code was vendored/copied; only published npm packages are used.

### Open source used for Google auth + backend stack (verified 31 Dec 2026)
- **google-auth-library 10.9.1** — Apache-2.0 — verifies Google ID tokens
  server-side (signature, audience, issuer, expiry, email_verified).
  v11 needs Node >= 22; v10 supports Node >= 18, matching engines >= 20.
- **ioredis 6.2.0** — MIT — Valkey/Redis client for `REDIS_URL`
  (Upstash Redis REST via fetch is the serverless alternative).
- Server software (optional, via docker/env): PostgreSQL (PostgreSQL
  License, not MIT), PostGIS (GPL-2.0-or-later), OpenSearch (Apache-2.0),
  Typesense server (GPL-3.0, **not** MIT; clients Apache-2.0), Valkey
  (BSD-3-Clause; Redis 7.4+ is RSALv2/SSPL, Redis 8 adds AGPLv3),
  Debezium + Kafka (Apache-2.0, future CDC). Full corrected table:
  `docs/ARCHITECTURE.md`.

## Run locally

```bash
cd devapatlaone
npm install
npm start            # http://localhost:8000 — site + /api/auth/* (demo OTP mode)
npm test             # pricing/coupon logic + OTP auth tests
npm run fetch-photos # optional: download the 79 sample photos into assets/
```

Product/category/hero photos are optional locally: until
`npm run fetch-photos` has downloaded them into `assets/products/` and
`assets/categories/`, `photo-fallback.js` automatically serves the same
Pexels photos from the CDN (see `docs/IMAGE-CREDITS.md`). On the live
host the CDN copy is primary (no local 404 flash); local dev is
local-first.

Without SMTP env vars the local server runs in **demo OTP mode**: the login
screen clearly says so and shows the code on screen. That is only for local
preview — production without SMTP fails closed (no code is shown or sent).
Without `GOOGLE_CLIENT_ID`, local preview shows a clearly-labelled **Demo
Google sign-in** panel (Admin/Rider/Customer) using the same server role
rules; demo Google is hard-blocked in production.

Local full-stack (optional): `docker compose up -d` (PostGIS + Valkey +
OpenSearch), then `node scripts/seed.mjs` and
`node scripts/index-search.mjs` with the env vars in `.env.example`.

## What's inside

- Header: **own original logo** (lime tile, grocery bag + leaf + speed ticks;
  `assets/logo.svg`, `logo-light.svg`, `logo-dark.svg`, `logo-mark.svg`,
  favicon + apple-touch + OG image), delivery-area picker (ETA changes), live
  search with suggestions, wishlist/orders/account/demo-admin, theme menu,
  Settings, cart button with count+total
- 72 original products in 8 categories (68 with real Pexels sample photos,
  4 with a clean icon tile; all 8 category tiles + 3 hero banners have photos), category pages, sort (price/discount/
  rating/popularity), veg-only + in-stock filters, product detail modal,
  ADD → quantity stepper, out-of-stock and low-stock states
- Hero/offer banners and working coupons: `FIRST50` (₹50 off ₹299+),
  `FREEDEL` (free delivery ₹99+), `FRESH20` (20% off up to ₹80, ₹199+)
- Cart drawer: quantity edit/remove, bill details (subtotal, savings, delivery
  fee free ≥ ₹199, handling free ≥ ₹499), free-delivery progress bar
- Checkout: saved/new address with validation (10-digit phone, 6-digit PIN),
  Cash on delivery (COD) only — UPI/card coming later, not selectable, place order
- Order confirmation + simulated tracking timeline (confirmed → packing →
  rider assigned → out for delivery → delivered), order history, reorder
- Wishlist, buy-again rail, footer with working category/help/company actions,
  mobile bottom nav, empty states, toasts, keyboard focus, aria labels,
  reduced-motion support, responsive phone + desktop
- **Email OTP login:** Login button / checkout prompt → email → 6-digit code
  boxes (paste + auto-advance), 30s resend cooldown, wrong/expired/locked
  errors; guests can browse/cart, login is required to place an order.
  Logged-in header/account, logout, checkout email prefilled, and
  cart/wishlist/orders/addresses namespaced per email in localStorage
  (guest cart/wishlist merge into the account on first login)
- **Theme:** one clean white + green Market theme only (v0.7.8); no switcher, old saved themes ignored.
- **Settings page (v4):** Display (comfortable/compact
  density, reduce-motion), Account (email, login/logout, name/phone profile,
  address shortcut), Notifications (order/offer toggles, local-only labelled),
  Delivery preferences (preferred area + ETA, delivery instructions shown at
  checkout, veg-only-by-default that applies to the catalogue), Language
  (English / Telugu / Hindi for main labels; product names stay English),
  Privacy & data (export JSON, clear cart/wishlist/orders, reset settings,
  clear all), About (version, guide, credits, demo limits). All persisted
  on-device; no fake buttons
- **Google admin + riders (v5):** Admin panel is restricted to Google
  sign-in with **exactly one email** (`ADMIN_EMAIL`, default
  `ch4225519@gmail.com`); no admin list, OTP login never grants admin.
  Admin → **Riders & access**: grant/deactivate/remove rider access by the
  rider's Google email (stored in Postgres `d1_rider_access` when
  `DATABASE_URL` is set, else in-memory demo store), assign riders to
  orders. Riders sign in with Google and get a dashboard (assigned
  deliveries, accept/decline, picked/out-for-delivery, delivered — reflected
  in customer tracking) only while their access is active; revocation
  applies immediately. Customers keep email-OTP (Google also works, as
  customer). Admin APIs are server-protected (401 guest / 403 non-admin).
- **Custom 404 + private staff access (v0.7.5):** unknown paths serve
  `404.html` (Market theme, search + popular categories); unknown
  `/api/*` still returns JSON 404. The main website shows no admin or
  delivery-partner links, buttons or emails — customers see only the
  shop and customer login. Staff access is private/direct only:
  open `https://devapatlaone.vercel.app/#admin` (admin Google account)
  or `https://devapatlaone.vercel.app/#rider` (granted delivery
  partner Google account), or sign in and use the role buttons that
  appear only for that signed-in role.
- **Backend stack (v6):** `GET /api/catalog`, `GET /api/search` (typo-
  tolerant), `POST /api/orders` (auth, server-recomputed prices, ACID stock
  decrement + transactional outbox when Postgres is configured),
  `GET /api/orders/mine`, admin/rider order APIs, `GET /api/dispatch/eta`
  (PostGIS `ST_Contains`/`ST_Distance` or haversine fallback),
  `GET /api/system/status` (component modes, shown in Admin → System).
  Every endpoint works with zero services configured via labelled
  fallbacks. Schema: `db/schema.sql`; seed/index: `scripts/`; local stack:
  `docker-compose.yml`; design + licence corrections: `docs/ARCHITECTURE.md`;
  CDC future: `docs/cdc.md`
- **Single-function API (v7.1 deploy fix):** Vercel Hobby allows max 12
  Serverless Functions per deployment; the first deploy failed with 16
  `api/*.js` files. The whole API is now ONE function
  (`api/index.js`) routing through `lib/router.js` to the same
  `lib/auth.js` / `lib/backend.js` handlers — every `/api/*` URL, method,
  auth/role check and response shape is unchanged, and `server.js` uses the
  same router locally. `tests/router.test.js` guards the function count.
- SEO/meta: title, description, Open Graph, canonical, JSON-LD Store schema,
  original SVG logo/favicon, apple-touch + OG PNG, `robots.txt`, `sitemap.xml`

## Document

- **Website guide (PDF):** `docs/DevapatlaOne-Website-Guide.pdf`
  (editable sources: `docs/DevapatlaOne-Website-Guide.md` / `.html`)
- **Photo credits:** `docs/IMAGE-CREDITS.md` — every sample photo, source and licence

## Architecture

```
index.html   semantic shell, all views, modals (incl. login), cart drawer
styles.css   design tokens, responsive layout, reduced-motion
app.js       catalogue data + pure bill/coupon logic (exported for tests)
             + browser app (state, rendering, localStorage, OTP login UI)
lib/auth.js  OTP + Google auth: hashing, expiry, attempts, rate limits,
             sessions with server-resolved roles, rider-access store
lib/backend.js catalog/search/orders/dispatch/system APIs (fallbacks incl.)
lib/db.js · lib/cache.js · lib/search.js · lib/dispatch.js  adapters
api/         Vercel serverless routes (auth, admin, rider, catalog, search,
             orders, dispatch, system)
db/schema.sql idempotent Postgres schema (PostGIS-guarded) + outbox
scripts/     seed.mjs (catalogue -> Postgres), index-search.mjs
docker-compose.yml  local PostGIS + Valkey + OpenSearch (+ cdc profile)
server.js    local dev server: static site + same /api handlers
tests/       node logic + auth + backend tests
```

Prices are **always recomputed from the catalogue in code**; stored cart data
only holds product ids and quantities, so editing localStorage cannot change
a price. Quantities are clamped to 0–10 and to available stock. User-entered
text (name/address) is HTML-escaped before rendering.

## What a real launch still needs

1. Backend + database are code-ready (v6); still needed: create the free
   Neon Postgres, run schema+seed, set env vars, real stock per dark store.
2. Auth is built (OTP + Google admin/riders); still needed: Google Cloud
   OAuth client + production env vars (below).
3. Payment gateway (e.g. Razorpay/Stripe) with server-verified webhook/signature
   before marking any order paid; coupon redemption in one atomic transaction.
4. Dark-store operations, picker flow, live rider location (rider
   assignment + status + ETA model are built; live GPS is not).
5. Production domain, HTTPS, canonical/sitemap with the real domain, Google
   Search Console verification, and a real returns/privacy policy.

## Deploy (free first, when approved)

Vercel Hobby free tier (static site + `api/` serverless functions, output =
repo root, no build command). Cloudflare Pages would serve the storefront
but not these Node API routes as-is, so Vercel is the recommended host.

### Turn on database + real OTP email (v0.7.2, Habeeb's step)
1. **Database:** Vercel → Project → **Storage → Neon → Create/Connect**
   (free tier; connect the existing Neon DB or create new). Env vars are
   set automatically — any of `DATABASE_URL` / `POSTGRES_URL` /
   `NEON_DATABASE_URL` / `POSTGRES_PRISMA_URL` works. Tables auto-create
   in schema **`devapatlaone`** (safe to share a Neon DB with other
   projects) and the 72-product catalogue auto-seeds on first use.
   **No manual SQL step.**
2. **Auth secret:** Vercel → Settings → Environment Variables → set
   `AUTH_SECRET` to a long random string (Production). Login fails closed
   without it; it is never derived from the database URL.
3. **OTP mail — pick one:** (a) **Resend** (free tier hosted service):
   Vercel Marketplace → Resend, or set `RESEND_API_KEY` manually.
   `MAIL_FROM` defaults to `onboarding@resend.dev`, which only delivers
   to the Resend account owner's email until a domain is verified in
   Resend. (b) **SMTP** via Nodemailer: `SMTP_HOST`, `SMTP_PORT`,
   `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` — Gmail with an
   **app password** (`smtp.gmail.com:587`) or Resend SMTP
   (`smtp.resend.com:587`, user `resend`, password = Resend API key).
Leave `DEMO_OTP` unset/false in production.

**Accounts added by admin only:** there is no open sign-up. Admin →
**Customers**: add a customer by email (+name), resend invite,
deactivate/reactivate/remove — only added (invited/active) customers can
log in with Google or email OTP, and deactivation/removal applies
immediately, even to live sessions. Riders likewise only when admin adds
them; admin is the one Google email. Invite email (Resend API or SMTP)
links to `APP_URL` (default https://devapatlaone.vercel.app) and
explains OTP login; if mail is not configured the account still saves
and the panel honestly shows mail was not sent. An email that has not
been added gets: "Account not added yet. Ask admin to add your email." The one admin email may
also shop as a customer via OTP (never admin role via OTP). Riders are
unchanged (Google + admin-granted rider access). Resend note: the
default `onboarding@resend.dev` sender only delivers to the Resend
account owner's email until a domain is verified in Resend — verify a
domain or use Gmail SMTP to email real customers. Check
`GET /api/system/status` — it reports `databaseConfigured`,
`mailProvider` (resend/smtp/none) and `authSecretConfigured` booleans
only, never values.

### Turn on real Google admin/rider sign-in (Habeeb's step, after deploy)
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth
   client ID → **Web application**.
2. Authorised JavaScript origins: `http://localhost:8000` and the deployed
   Vercel domain (e.g. `https://devapatlaone.vercel.app`). No redirect URI
   is needed for the Google Identity Services ID-token flow used here.
3. In Vercel env vars set `GOOGLE_CLIENT_ID` (the client ID — public, not
   a secret; no client secret is needed) and `ADMIN_EMAIL` (the ONE admin
   Google email; default in code is `ch4225519@gmail.com`).
4. Sign in with that Google account → Admin → Riders & access → grant each
   rider by their Google email. Riders then sign in with Google.

### Turn on the backend stack (free tiers)
Neon Postgres free (Storage → Neon in Vercel; auto-migrate + auto-seed,
optional `CREATE EXTENSION postgis;` in the Neon SQL editor for geo
dispatch), Upstash Redis free
(`UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN`). Search then uses
Postgres pg_trgm automatically — OpenSearch has no true free managed tier,
so it stays a self-host option (`OPENSEARCH_URL`, docker-compose).

## Free open-source components (verified on GitHub, 31 Dec 2026)

| Component | GitHub repo | Licence (SPDX) | Activity verified |
|---|---|---|---|
| Nodemailer (SMTP OTP mail) | https://github.com/nodemailer/nodemailer | MIT-0 | v11.4.1, updated 31 Dec 2026 |
| pg / node-postgres (DB client) | https://github.com/brianc/node-postgres | MIT | pg 8.23.1, updated 31 Dec 2026 |
| PostgreSQL (database) | https://github.com/postgres/postgres (official mirror) | PostgreSQL | updated 31 Dec 2026 |
| Neon core (serverless Postgres) | https://github.com/neondatabase/neon | Apache-2.0 | updated 31 Dec 2026 |
| @neondatabase/serverless (evaluated, not adopted — pg works on Vercel Node) | https://github.com/neondatabase/serverless | MIT | v1.2.2, commit 26 Nov 2026 |
| Resend Node SDK (evaluated, not adopted — OTP mail uses plain `fetch`, no extra dep) | https://github.com/resend/resend-node | MIT | v6.51.3, commit 30 Dec 2026 |
| google-auth-library (Google ID tokens) | https://github.com/googleapis/google-auth-library-nodejs | Apache-2.0 | v10.9.1 used |

Hosted free tiers are **services, not open source themselves**: Neon
hosted Postgres and Resend hosted email (their cores/SDKs above are
open source). Everything the code depends on is free/open-source.

## Security checklist (14) — current status

| # | Check | Status |
|---|-------|--------|
| 1 | Username enumeration | Implemented — OTP request always returns the same generic message; no passwords |
| 2 | IDOR / URL ID manipulation | Implemented for APIs — HMAC-signed HttpOnly session, roles re-resolved server-side per request, orders/mine + rider orders scoped to the session email; browser demo orders are local only |
| 3 | /admin protection | Implemented — Google sign-in, exactly one `ADMIN_EMAIL`, admin APIs 401/403 tested; inventory/orders data still demo until Postgres is configured |
| 4 | API key exposure | Implemented — SMTP/DB/secret values only in server env vars, never in browser code |
| 5 | AI prompt injection | N/A — no AI feature |
| 6 | Admin at signup | Implemented — OTP/Google signup is customer unless the verified email is the one admin email or an admin-granted active rider; no role comes from the client |
| 7 | Price editing | Implemented — client totals recomputed from catalogue; `POST /api/orders` recomputes from server price book/DB and rejects out-of-stock |
| 8 | Fake payment | N/A/blocked — payments are labelled demo; real launch needs gateway webhook verification |
| 9 | Coupon reuse | Partial — rules/minimums/caps enforced + tested; atomic one-time redemption needs a backend |
| 10 | Negative quantities | Implemented — clamped 0–10 and ≤ stock, unit-tested |
| 11 | Login code guessing | Implemented + tested — crypto-random 6-digit OTP, stored only as HMAC hash, 5-min expiry, single-use, max 5 attempts, 30s resend cooldown, per-email/IP rate limits, timing-safe compare, no OTP in logs |
| 12 | Database attacks | Implemented (code) — parameterised queries only, transactional stock+outbox; enable RLS/roles on the DB for launch. No DB = in-memory demo store |
| 13 | .env exposure | Implemented — `.env*` gitignored, only `.env.example` with names |
| 14 | Malicious file upload | N/A — no uploads |

XSS: user input is escaped before rendering. No secrets, no external scripts,
no hotlinked images.

- **v0.7.6 UI + errors + COD + app:** full UI/error audit fixes (tablet header overflow, mobile catalog grid, location truncation, tap targets), Cash on Delivery ONLY (UPI/card later, not selectable; server enforces COD), installable PWA (manifest + service worker + icons, API network-only), entry splash animation (own logo, ~1.2s, tap-skip, once/session, reduced-motion off) with staggered hero/category entrance.
- **v0.7.7 phone dock:** floating bottom dock on phones (≤768px) — Home / Categories / Search / Cart with count badge / Account, own SVG icons, active state, safe-area aware, hides on checkout, cart drawer, modals and while typing; sticky cart bar sits above it. Desktop unchanged.
- **v0.7.7 open login + live wording + top dock:** customer login is OPEN (Google or email OTP, no invite needed; admin customer list/invite mail optional, deactivation still blocks that customer). Admin still one Google email; delivery riders only when admin adds them. Demo banner/wording removed from customer UI — live Cash on Delivery wording. Sticky top header dock polished (desktop + mobile, no overflow). Cart animations: fly-to-cart image, badge pop, drawer slide-in, stepper pop, total count-up, empty-cart float (reduced-motion off).
- **v0.7.12 legal pages:** Website Guide removed from app UI (docs stay in repo, unlinked); Terms & Conditions, Privacy Policy, Refund & Cancellation, Delivery Policy and Contact & Grievance added as hash routes (#terms #privacy #refunds #delivery #contact) with footer/Settings links. India law references (Consumer Protection Act 2019, E-Commerce Rules 2020, DPDP Act 2023, IT Act 2000); COD only; no GST/address/phone invented — owner should add real business contact/GST details before scaling.
- **v0.7.10 entry splash:** realistic Market cream/green background (soft shapes + dot pattern), animated own logo (bounce, speed ticks draw, leaf sway), wordmark letters stagger, progress bar, haptic vibration on splash tap/ADD/dock where supported, tap-skip, once/session, reduced-motion off.
- **v0.7.9 error-audit fixes:** hash deep-link/back-button routing, stray header tag, manifest/robots/sitemap stale+relative URLs, API catalog/search image URLs now Pexels CDN (local jpg paths 404 live), API trailing-slash redirect, security headers.
- **v0.7.8 single Market theme:** theme switcher and Settings theme section removed; Fresh/Dark/Sunny/Ocean/Village gone. One clean white + green Market look (reference-inspired layout only, own branding/products).

- **v0.7.19 premium redesign:** deep forest green + warm cream + marigold gold, editorial serif headings/prices, larger product photos, premium header/deals/settings/cart/dock. Preview approved by Habeeb 1 Jan 2027.
- **v0.7.23 fix audit (local preview, not pushed):** Content-Security-Policy header added in vercel.json (Google sign-in + Pexels photos allowed, tested in browser), theme-color JS override aligned to premium green #143c2a, Twitter large-image card. Layout fix for all home sections (one section/card system: uniform heads, fixed card rows, ADD never clipped, phone hero/offers compact). Patterns added original: optimistic cart with save-failure revert, Ctrl/Cmd+K search with arrow-key suggestions, admin stock/order-stage charts from stored demo data (labelled, not live revenue), GitHub Actions CI running npm test.
- **v0.7.22 declutter + smooth animations:** static offer strip, full dock labels, no stacking section titles, toast/cart-bar overlap fixes, heavy magnetic/tilt/parallax effects removed, deterministic scroll-spy. Preview approved by Habeeb 2 Jan 2027.
- **v0.7.20 icon system:** one consistent original SVG icon set (40 symbols, 24px grid) across header, categories, dock, settings, admin, tracking and empty states — ScrollTide-inspired, no copied assets. Preview approved by Habeeb 1 Jan 2027.
- **v0.7.18 admin-only accounts + animations:** all accounts (customers + riders) added by admin only, unadded login denied, organised admin tabs/forms/tables, ScrollTide-inspired original animations (scroll-reveal stagger, followspot tabs, offer ticker, deal counters, magnetic buttons, card tilt, hero parallax, page transitions, skeleton shimmer; reduced-motion off). Preview approved by Habeeb 1 Jan 2027.
- **v0.7.17 whole UI + layout + Settings fix:** search placeholder/mic, Settings rows/cards/toggles, dock active state, tap targets, toast overlap, modal/catalog/footer polish. Preview approved by Habeeb 1 Jan 2027.
- **v0.7.16 UI + layout fix:** logo contrast on maroon, festive subtitle, equal-height deals/hero cards, offer strip grid/snap-scroll, consistent category/product cards, bigger tap targets, section rhythm + 1280px wrap, tablet/small-phone grids. Preview approved by Habeeb 1 Jan 2027.
- **v0.7.15 bottom dock animation + style:** floating dark pill dock (phone only), gold active tab with measured sliding indicator, icon/label bounce on tab change, press ripple + scale, cart badge pop, entry rise-in, hide on scroll down / show on scroll up (hysteresis, always visible near top, never in checkout/modal/drawer/keyboard), cart bar + toast glide into the dock's place so nothing overlaps, safe-area aware, haptic tap, all dock animation off with reduced motion.
- **v0.7.14 scrolling fix:** only the category tabs pin to the top while scrolling (logo/minutes/search scroll up and away, measured `--header-hide`); each home section title sticks just below the tabs; anchor/scroll offsets, rail swipe no longer traps vertical page scroll, rail position preserved on ADD re-render, instant view-change scroll (no smooth-scroll fighting), mobile + desktop.
- **v0.7.13 all home sections:** category icon tabs + full Shop by category grid (8), Order Again, Best Sellers, Top Deals, New Launch, Fresh Picks, Snacks Corner, Drinks & Juices, Dairy & Breakfast, Staples & Kitchen, Home & Beauty and Party Specials rails — real products/photos/prices/discounts, working ADD, See-all filters catalog; mobile + desktop.
- **v0.7.12 festive home:** screenshot-inspired original redesign — bold "DevapatlaOne in 12 minutes" header, HOME location, dark pill search with voice search (Web Speech, typing fallback), icon category tabs, New Year Deals banner + deal cards grid with own photos, party specials strip, dark phone dock (Home/Order Again/Categories/Cart/Account); desktop adapted wide, no dock. No Blinkit branding/assets copied.
