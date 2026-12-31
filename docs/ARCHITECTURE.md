# DevapatlaOne architecture — Blinkit-style components, free/open-source stack (v6)

DevapatlaOne is an original Blinkit-**style** store. This document maps the
classic quick-commerce backend components (as in the table Habeeb pasted)
to what is implemented here, what is code-ready vs actually running, and
the **corrected licences** (checked 31 Dec 2026 — sources at the end).

## Component map

| # | Component (Blinkit-style) | DevapatlaOne implementation | Status |
|---|---------------------------|-----------------------------|--------|
| 1 | PostgreSQL — orders (ACID) | `d1_orders` + `d1_order_items`; `POST /api/orders` recomputes prices server-side, decrements stock and writes an outbox row in **one transaction** (`lib/backend.js`) | Runs when a DB env var is set (auto-migrate+seed, schema `devapatlaone`). Fallback: labelled demo order in browser |
| 2 | PostgreSQL — catalog | `d1_categories`, `d1_products`, `d1_inventory`; `GET /api/catalog`; seed via `scripts/seed.mjs` (72 products) | Code-ready; fallback: built-in local catalogue |
| 3 | Elasticsearch → **OpenSearch** or Typesense | `lib/search.js` REST adapters (no heavy client) + `scripts/index-search.mjs`; fallback chain OpenSearch → Typesense → Postgres `pg_trgm` → local typo-tolerant search | Code-ready; default free path = pg_trgm/local (see hosting caveat) |
| 4 | Redis hot layer → **Valkey**/Redis | `lib/cache.js`: Upstash Redis REST (fetch) or ioredis for `REDIS_URL`; catalog/search/ETA cached with TTL, invalidated on order/stock change | Code-ready; fallback: in-memory TTL cache |
| 5 | PostgreSQL cold/inventory + CDC Debezium→Kafka | Inventory in Postgres; **transactional outbox** table `d1_outbox` written with every order/status change; Debezium/Kafka in docker-compose `cdc` profile | Outbox implemented; CDC **docs-only/future** (`docs/cdc.md`), not running |
| 6 | PostgreSQL + **PostGIS** dispatch | `d1_delivery_zones` (geography centre/boundary, GiST indexes), `d1_rider_locations`, `d1_assignments`; `GET /api/dispatch/eta` uses `ST_Contains`/`ST_Distance` | Code-ready when PostGIS extension enabled; fallback: haversine ETA over 6 demo areas |

Auth sits across all of it (v5): customers = email OTP (Nodemailer) or
Google; **admin = Google sign-in with exactly one email** (`ADMIN_EMAIL`,
default `habeebc84@gmail.com`); **riders = Google sign-in + active
rider-access record granted by admin** (`d1_rider_access`,
`/api/admin/riders`). Roles are resolved server-side on every request.

## Licence corrections to the pasted table

| Software | Pasted table said | Verified licence |
|----------|-------------------|------------------|
| PostgreSQL | "MIT" | **PostgreSQL License** — its own permissive OSI licence, similar to BSD/MIT but not MIT |
| OpenSearch | Apache 2.0 | ✅ **Apache-2.0** |
| Typesense | "MIT" | ❌ Server is **GPL-3.0**; official client libraries are Apache-2.0. Running the server as a separate daemon is the intended use; distributing modified server code triggers GPL |
| Redis | (hot layer) | Redis ≤7.2 BSD-3-Clause; **7.4 RSALv2/SSPL** (source-available, not OSI open source); **8.x RSALv2/SSPL/AGPLv3** tri-licence |
| Valkey | — | **BSD-3-Clause** (Linux Foundation fork of Redis 7.2.4) — what docker-compose runs |
| PostGIS | — | **GPL-2.0-or-later**. Querying it via SQL does not make this app GPL (PostGIS FAQ) |
| Debezium | Apache 2.0 | ✅ **Apache-2.0** |
| Apache Kafka | Apache 2.0 | ✅ **Apache-2.0** (commercial distros add their own terms) |
| pg (node-postgres) | — | **MIT** |
| ioredis | — | **MIT** (v6.2.0, Node ≥20) |
| google-auth-library | — | **Apache-2.0** (v10.9.1 used; v11 needs Node ≥22) |
| Nodemailer | — | **MIT-0** |
| H3 (optional, not used) | — | Apache-2.0; hex indexing noted for future zone analytics only |

## Data flow

```
Browser (static storefront, themes/settings, demo cart)
  │  /api/auth/*        OTP (customers) · Google ID token (admin/riders)
  │  /api/catalog       cache-aside -> Postgres catalog | local catalogue
  │  /api/search?q=     cache-aside -> OpenSearch | Typesense | pg_trgm | local
  │  /api/orders        auth -> server price recompute -> TXN: order+items
  │                     + stock decrement + outbox row -> cache invalidate
  │  /api/orders/mine · /api/admin/orders · /api/rider/orders (role-checked)
  │  /api/dispatch/eta  cache-aside -> PostGIS ST_Contains/ST_Distance | haversine
  └  /api/system/status component modes (configured vs fallback, no secrets)
Postgres ──(future)──> Debezium (WAL) ──> Kafka ──> OpenSearch / S3+Hudi
Outbox table is the relay point until CDC is switched on.
```

## Free-tier hosting plan (when Habeeb approves push/deploy)

- **Vercel Hobby (free):** static site + `api/` serverless functions.
- **Neon Postgres (free):** preferred database — Habeeb's Supabase free
  projects are already used. Vercel → Storage → Neon → Create/Connect
  sets env automatically (`DATABASE_URL`/`POSTGRES_URL`/
  `NEON_DATABASE_URL`/`POSTGRES_PRISMA_URL` all accepted, pooled first).
  On first DB use the app auto-migrates into schema **`devapatlaone`**
  (safe on a shared Neon DB) and auto-seeds the catalogue — no manual
  SQL. Optional: `CREATE EXTENSION postgis;` for geo dispatch.
- **Upstash Redis (free tier):** hot cache via REST — serverless-friendly,
  no persistent connection needed. Set `UPSTASH_REDIS_REST_URL` +
  `UPSTASH_REDIS_REST_TOKEN`. (Local docker uses Valkey + `REDIS_URL`.)
- **Search:** OpenSearch has **no true free managed tier** — that is the
  caveat in the pasted quick-start. Default hosted search is therefore
  **Postgres pg_trgm** (free, typo-tolerant, good at this catalogue size).
  OpenSearch/Typesense adapters are ready for self-hosting (docker) or a
  paid cluster later; Typesense Cloud is paid per cluster-hour.
- **Google auth:** create an OAuth Web client in Google Cloud Console
  (authorised JavaScript origins: `http://localhost:8000` + the Vercel
  domain), set `GOOGLE_CLIENT_ID` + `ADMIN_EMAIL` in Vercel env. No client
  secret is needed for the ID-token flow. Never paste secrets in chat.
- **Mail:** `RESEND_API_KEY` (Resend HTTPS API via fetch, no SDK dep;
  default sender onboarding@resend.dev delivers only to the Resend
  account owner until a domain is verified) or SMTP via Nodemailer
  (Gmail app password / Resend SMTP). `AUTH_SECRET` must be set in
  Vercel env; production login fails closed without it.

Low-ops alternative from the pasted table (Supabase + Typesense) is **not**
the chosen path: Supabase free projects are used up, and Typesense Cloud
is paid. Neon + pg_trgm + Upstash keeps the whole stack on free tiers.

## Local full-stack (docker)

```bash
docker compose up -d                 # postgis/postgis, valkey, opensearch
DATABASE_URL=postgres://devapatlaone:devapatlaone@localhost:5432/devapatlaone \
  node scripts/seed.mjs              # schema + 72 products + zones
OPENSEARCH_URL=http://localhost:9200 node scripts/index-search.mjs
DATABASE_URL=... REDIS_URL=redis://localhost:6379 \
  OPENSEARCH_URL=http://localhost:9200 npm start
docker compose --profile cdc up -d   # optional future Kafka + Debezium
```

Local-dev passwords in compose are throwaway; OpenSearch security is
disabled locally only. **Verification honesty:** this build was made in a
VM without Docker, so compose/SQL were validated statically (YAML parse,
idempotency markers) and all fallback paths were unit/browser tested;
the live-service paths are code-ready but were **not** run against real
Postgres/OpenSearch/Valkey in this session.

## Sources checked (31 Dec 2026)

- PostgreSQL License: https://wiki.postgresql.org/wiki/FAQ
- Typesense GPL-3.0: https://github.com/typesense/typesense
- Redis/Valkey licences: https://acemq.com/guides/redis-licensing/
  (summarising redis.io/legal/licenses + valkey.io)
- PostGIS GPL-2.0-or-later: https://www.postgis.net/documentation/faq/gpl-license/
- OpenSearch/Kafka Apache-2.0, PostGIS: https://databaseradar.com/trackers/license-changes/
- Debezium Apache-2.0: https://debezium.io/license/
- npm registry (version/licence/engines): google-auth-library, ioredis, pg, nodemailer

## Deployment shape (Vercel Hobby)

One Serverless Function total: `api/index.js` -> `lib/router.js` ->
`lib/auth.js` / `lib/backend.js` handlers. Vercel Hobby caps a deployment at
12 functions; the original 16 per-endpoint files failed the first deploy
("No more than 12 Serverless Functions can be added to a Deployment on the
Hobby plan"). Endpoint URLs are unchanged. Static files are served from the
repo root; product photos fall back to the Pexels CDN until the binary
assets are uploaded to GitHub.

## Open-source verification — database + OTP mail (GitHub, 31 Dec 2026)

Checked live via the GitHub connector (repo search + LICENSE/package.json
+ latest commit) on 31 Dec 2026:

| Repo | Licence (SPDX) | Version/activity | Use here |
|---|---|---|---|
| https://github.com/nodemailer/nodemailer | MIT-0 | 11.4.1; repo updated 31 Dec 2026, latest commit 30 Dec 2026 | SMTP OTP mail (adopted) |
| https://github.com/brianc/node-postgres | MIT | pg 8.23.1; updated 31 Dec 2026 | Postgres client (adopted) |
| https://github.com/postgres/postgres | PostgreSQL (official mirror; COPYRIGHT file) | updated 31 Dec 2026 | Database engine |
| https://github.com/neondatabase/neon | Apache-2.0 | updated 31 Dec 2026 | Neon core; hosted Neon is a free-tier **service** |
| https://github.com/neondatabase/serverless | MIT | @neondatabase/serverless 1.2.2; latest commit 26 Nov 2026 | Evaluated, **not adopted**: pg pooling/transactions already work on Vercel Node functions; edge driver would be churn |
| https://github.com/resend/resend-node | MIT | resend 6.51.3; latest commit 30 Dec 2026 | Evaluated, **not adopted**: one HTTPS `fetch` to api.resend.com needs no SDK dependency. Resend hosted email is a free-tier **service** |

Only free/open-source code is depended on; Neon/Resend free tiers are
hosted services and are labelled as such.

## Invite-only customer access (v0.7.3)

`devapatlaone.d1_customer_access` (email, name, status
invited/active/deactivated, invited_by, timestamps). Admin (one Google
email) manages invites at Admin → Customers & invites
(`/api/admin/customers`, admin-session only). In production with a DB
configured, OTP request/verify and Google customer sign-in require an
invited/active record (admin email exempt as customer; rider/admin
roles unchanged); deactivation is rechecked per request so live
sessions lose access immediately. Invite mail goes via Resend HTTPS
API (`RESEND_API_KEY`) or SMTP (Nodemailer) with an `APP_URL` login
link; unconfigured mail saves the invite and reports `mailSent:false`.
Local demo uses the in-memory store and stays open for trying the flow.
