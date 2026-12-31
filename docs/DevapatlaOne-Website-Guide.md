# DevapatlaOne — Website Guide

*Demo quick-commerce storefront for Devapatla · v7, 31 Dec 2026 · GitHub: habeebc84-create/devapatlaone · Deployed on Vercel Hobby (single-function API)*

![DevapatlaOne logo](../assets/logo.svg)

![DevapatlaOne home (desktop, Fresh theme)](img/desktop-v7.jpg)

## What this is
DevapatlaOne is an original Blinkit-**style** grocery website: deep-green Fresh header (default theme) with its own logo, delivery-time chip, live search, category tiles with real photos, dense product rails, cart, coupons, demo checkout and simulated order tracking. Branding, product names, prices and code are original — no other brand's logo, assets, product photos or copy are used.

**Honest demo label:** checkout, payment and delivery are simulated in the browser. No real payment is taken, nothing is delivered, and cart/wishlist/addresses/orders live only in the visitor's `localStorage`.

## Features
- **Home:** 3 photo offer banners, coupon strip, 8 photo category tiles, Bestsellers / Today's big discounts / Fresh fruits, veg & dairy / Snacks & cold drinks rails, Buy-again rail.
- **Catalogue:** 72 products in 8 categories; **68 products have a real sample photo** (Pexels, see IMAGE-CREDITS.md), 4 keep a clean icon tile (Jaggery Block, Coconut Hair Oil, Ragi Flour, Buttermilk Spiced). Category filter, search with photo suggestions, sort, veg-only and in-stock filters, discount badges, delivery-time chip, ADD → quantity stepper, out-of-stock/low-stock states, product detail modal with photo.
- **Location:** 6 Devapatla-area choices; ETA updates in the header and on product cards.
- **Cart & coupons:** photo thumbnails, bill details, free-delivery progress (free ≥ ₹199, handling free ≥ ₹499), coupons FIRST50 / FREEDEL / FRESH20, mobile sticky "View cart" bar.
- **Checkout (demo):** saved/new address with validation (10-digit phone, 6-digit PIN), Cash on delivery (COD) only — UPI/card coming later, not selectable, place order.
- **Orders:** confirmation, 5-stage simulated tracking, order history, reorder, wishlist.
- **Email OTP login:** tap **Login** (or checkout prompts you) → enter email → 6-digit code boxes with paste/auto-advance, 30-second resend cooldown, clear wrong/expired/too-many-attempts errors. Guests can browse and fill the cart; login is required to place an order. After login the header/account show your email, checkout email is prefilled, and cart/wishlist/orders/addresses are saved per email on the device (guest cart/wishlist merge in on first login). Logout is in Account.
- **Own logo (v4):** original hand-coded SVG mark — lime tile, grocery bag, leaf and speed ticks — in the header, login, footer, favicon, apple-touch icon, OG image and this guide. Files: `assets/logo.svg`, `logo-light.svg`, `logo-dark.svg`, `logo-mark.svg`.
- **Themes (v7):** **Fresh** (deep-green header, warm cream background, lime cart/accent — default for new visitors), Village Market (tomato-red + marigold), Dark, Sunny (classic yellow) and Ocean (teal). Switch from the header ◐ menu or Settings → Appearance. A saved choice is always respected; the choice is remembered on the device, applies before first paint, and a first visit follows the device light/dark preference (dark device → Dark, otherwise Fresh).
- **Settings (v4):** Appearance (theme, density, reduce motion), Account (login/logout, profile, address), Notifications (local-only toggles), Delivery preferences (preferred area/ETA, delivery instructions, veg-only default), Language (English/Telugu/Hindi main labels; product names stay English), Privacy & data (export JSON, clear cart/wishlist/orders/settings/all), About. Everything saves on the device and actually applies.
- **Google admin + riders (v5):** Admin is restricted to Google sign-in with **exactly one email** (`ADMIN_EMAIL`, default `ch4225519@gmail.com`) — no admin list, and email-OTP login never grants admin. Admin panel tabs: Overview & orders (assign riders), **Riders & access** (grant/deactivate/remove rider access by Google email), Inventory, System. Riders sign in with Google and get a dashboard (assigned deliveries, accept/decline, picked/out-for-delivery, delivered — reflected in customer tracking) only while admin-granted access is active; revocation applies immediately. Customers keep email OTP (Google also works, as customer). Roles are resolved on the server for every request; admin APIs return 401/403 to everyone else.
- **Backend stack (v6):** optional PostgreSQL (orders/catalog/inventory, ACID + transactional outbox), OpenSearch/Typesense/pg_trgm search, Valkey/Redis/Upstash hot cache, PostGIS dispatch ETA — each with an honest labelled fallback so the site works with zero services configured. Admin → System shows each component's mode. Design, corrected licences and free-tier plan: `docs/ARCHITECTURE.md`; CDC future: `docs/cdc.md`.

![Mobile home (Village Market)](img/mobile-v7.jpg) ![Settings — theme picker](img/settings-v7.jpg) ![Dark theme](img/dark-v4.jpg)

![Logo sheet](img/logo-v4.jpg)

## How the customer flow works
1. Pick delivery area → ETA shows in the header.
2. Browse categories/rails or search → open a product → ADD (stepper adjusts quantity).
3. Open cart → apply coupon → check bill → checkout → login with email OTP if asked → save address → choose demo payment → place demo order.
4. Track the simulated order (confirmed → packing → rider assigned → out for delivery → delivered), then reorder from Orders.

## Email OTP login — how it works, demo vs real
1. Enter email → server generates a crypto-random 6-digit code, stores **only its HMAC hash**, 5-minute expiry, single-use, max 5 wrong attempts, 30-second resend cooldown, rate limits per email/IP.
2. **Real mode:** the code is emailed via **Resend HTTPS API** (`RESEND_API_KEY`, plain fetch, no SDK) or **Nodemailer** (open source, MIT-0, github.com/nodemailer/nodemailer) over SMTP. Session = HMAC-signed HttpOnly cookie, 7 days. **pg / node-postgres** (MIT) stores challenges/users/orders in Postgres (schema `devapatlaone`, auto-migrate + auto-seed) when a database env var is set (Neon free tier); otherwise server memory (local/demo only).
3. **Demo mode (this preview):** no SMTP is configured, so the login screen clearly says demo mode and shows the code on screen. In production without SMTP the login fails closed — no code is shown. Better Auth (MIT) was checked and not used: its OTP plugin needs a heavier framework + DB-adapter setup than this static site needs. **Invite-only:** in production only admin-invited customer emails can log in (Admin → Customers & invites; invite email via Resend/SMTP; deactivation applies immediately).
4. **To turn on real email after hosting (Habeeb's step):** Vercel → Storage → Neon → Create/Connect (free, env auto-set, no manual SQL); set `AUTH_SECRET`; then either `RESEND_API_KEY` (Marketplace → Resend; default sender only reaches the Resend account owner until a domain is verified) or SMTP vars `SMTP_HOST/PORT/SECURE/USER/PASS` + `MAIL_FROM` — Gmail app password (`smtp.gmail.com:587`) or Resend SMTP (`smtp.resend.com:587`). Never paste secret values in chat or code; `.env.example` lists names only.

![Login with email OTP](img/login-v3.jpg)

## Google admin & riders — roles, demo vs real (v5)

| Role | How they sign in | Access |
|------|------------------|--------|
| Admin | Google, **only** the one `ADMIN_EMAIL` | Admin panel: orders, rider access grant/revoke, inventory, system status |
| Rider | Google + active access granted by admin | Rider dashboard: assigned deliveries, accept/decline, picked, delivered |
| Customer | Email OTP or Google | Shop, cart, checkout, orders, tracking |

![Login — Google for admin/riders, OTP for customers](img/google-login-v5.jpg)

1. **Real Google:** the browser gets a Google ID token (Google Identity Services); the server verifies it with **google-auth-library** (Apache-2.0) — signature, audience, issuer, expiry, `email_verified` — then resolves the role from the verified email. The client never supplies a role.
2. **Demo Google (this preview):** no `GOOGLE_CLIENT_ID` is configured, so login/admin/rider screens show a clearly-labelled demo panel (Admin / Rider / Customer). It uses the same server role rules; only the identity proof is simulated, so it is hard-blocked in production.
3. **Granting a rider:** Admin → Riders & access → enter the rider's Google email (+ name/phone/vehicle) → Grant. Deactivate/remove any time; the rider loses access immediately, even with a live session.
4. **To turn on real Google after hosting (Habeeb's step):** Google Cloud Console → Credentials → Create OAuth client ID → Web application; authorised JavaScript origins `http://localhost:8000` + the Vercel domain (no redirect URI needed); set `GOOGLE_CLIENT_ID` (public ID, no client secret needed) and `ADMIN_EMAIL` in Vercel env vars. Never paste secrets in chat.

![Admin — Riders & access](img/riders-v5.jpg) ![Rider dashboard](img/rider-v5.jpg)

## Custom 404 + private staff access (v0.7.5)

Unknown paths serve `404.html` (Fresh theme, search + popular categories); unknown `/api/*` still returns JSON 404. The main website shows no admin or delivery-partner links, buttons or emails — customers see only the shop and customer login. Staff access is private/direct only: `https://devapatlaone.vercel.app/#admin` (admin Google account) or `https://devapatlaone.vercel.app/#rider` (granted delivery partner), or the role buttons shown only after that role signs in.

## Backend stack — Blinkit-style components, free/open-source (v6)

| Component | Implementation | Licence (verified) |
|-----------|----------------|--------------------|
| PostgreSQL orders/catalog/inventory | `db/schema.sql`, ACID orders + stock + outbox, `scripts/seed.mjs` | PostgreSQL License (not MIT) |
| Search | OpenSearch / Typesense REST adapters, pg_trgm + local fallback | OpenSearch Apache-2.0; Typesense server GPL-3.0 (not MIT) |
| Hot cache | Upstash Redis REST or ioredis (Valkey/Redis), TTL + invalidation | Valkey BSD-3; Redis 7.4+ RSALv2/SSPL, 8.x +AGPLv3 option |
| Dispatch geo | PostGIS `ST_Contains`/`ST_Distance`, haversine fallback | PostGIS GPL-2.0-or-later |
| CDC | Transactional outbox now; Debezium→Kafka later (`docs/cdc.md`) | Apache-2.0 (both) |

Free hosting plan: Vercel (site+APIs) + Neon Postgres free (Supabase free projects are used) + Upstash Redis free; search defaults to Postgres pg_trgm because OpenSearch has no true free managed tier. Local full-stack: `docker compose up -d`. Full detail: `docs/ARCHITECTURE.md`.

![Admin — System status](img/system-v6.jpg)

## Photos
Sample photos from **Pexels** under the Pexels licence (free to use; attribution not required). Full per-photo list: `docs/IMAGE-CREDITS.md`. Images are stored in `assets/products/` and `assets/categories/`, resized/compressed (about 1.7 MB total for 79 photos), lazy-loaded below the fold, with alt text. Before a real launch, replace sample photos with the shop's own product photos.

## Run locally
```bash
cd devapatlaone
npm install
npm start     # http://localhost:8000 — site + OTP API in demo mode
npm test      # logic + auth (OTP/Google/roles) + backend tests
```

## GitHub & host free (next, on approval)
This code lives in the GitHub repo `habeebc84-create/devapatlaone` (index at root, no build step) and is **not deployed/hosted yet**. Next, on Habeeb's approval: deploy free on Vercel (static + `api/` functions, output = repo root), set the env vars above for real Google/OTP/database, verify the live link on desktop + mobile, and update the canonical/sitemap domain.

## Next steps for a real store
- Backend + database are code-ready (v6); still needed: connect free Neon Postgres in Vercel Storage (auto-migrate+seed), set AUTH_SECRET + mail env, real stock per dark store.
- Auth is built (OTP + Google admin/riders); still needed: Google Cloud OAuth client + production env vars, live rider GPS/maps.
- Payment gateway with server-verified webhook before marking any order paid; coupon redemption in a transaction.
- Shop's own product photos, real prices/stock, FSSAI/GST details, returns/refund policy, support contact.
- Analytics, Search Console, custom domain, backups and monitoring.

## Security & SEO notes
Prices are always recomputed from the catalogue (never trusted from stored cart data), quantities are clamped, user input is escaped, no API keys/secrets are in the site, `.env*` is gitignored. SEO: title/description/Open Graph/JSON-LD, semantic headings, alt text, `robots.txt` + `sitemap.xml` (update the domain after deploy). The 14-point security checklist and its demo limitations are in the README.

## v0.7.6 — UI fixes, COD only, installable app, entry animation

Tablet/mobile overflow and catalog-grid fixes, bigger tap targets. Payment is **Cash on delivery (COD) only** for now; UPI/card come later and are not selectable. The site is an installable PWA (manifest, icons, service worker; API always network). Opening shows a short own-logo splash (~1.2s, tap to skip, once per session, off with reduced motion) with staggered entrance.

## v0.7.7 — Phone bottom dock

On phones the site now has a floating bottom dock like a phone app: Home, Categories, Search, Cart (with item-count badge) and Account. It highlights where you are, respects the phone safe area, and hides during checkout, in the cart drawer/modals and while the keyboard is open. The green View-cart bar sits above the dock. Desktop is unchanged.

Customer login is open — anyone can sign up with Google or email OTP, no invite needed. Delivery riders can sign in only after admin adds their Google email. Payment is Cash on Delivery.
