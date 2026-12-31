# DevapatlaOne architecture — Blinkit-style components, free/open-source stack (v6)

DevapatlaOne is an original Blinkit-**style** store. This document maps the
classic quick-commerce backend components (as in the table Habeeb pasted)
to what is implemented here, what is code-ready vs actually running, and
the **corrected licences** (checked 31 Dec 2026 — sources at the end).

## Component map

| # | Component (Blinkit-style) | DevapatlaOne implementation | Status |
|---|---------------------------|-----------------------------|--------|
| 1 | PostgreSQL — orders (ACID) | `d1_orders` + `d1_order_items`; `POST /api/orders` recomputes prices server-side, decrements stock and writes an outbox row in **one transaction** (`lib/backend.js`) | Code-ready; runs when `DATABASE_URL` set. Fallback: labelled demo order in browser |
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
  projects are already used. Neon supports PostGIS + pg_trgm:
  run `CREATE EXTENSION postgis;` then `node scripts/seed.mjs` with
  `DATABASE_URL` set in Vercel env.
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
- **Mail:** Gmail app password or Resend free SMTP for OTP email.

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

One Serverless Function total: `api/[...path].js` -> `lib/router.js` ->
`lib/auth.js` / `lib/backend.js` handlers. Vercel Hobby caps a deployment at
12 functions; the original 16 per-endpoint files failed the first deploy
("No more than 12 Serverless Functions can be added to a Deployment on the
Hobby plan"). Endpoint URLs are unchanged. Static files are served from the
repo root; product photos fall back to the Pexels CDN until the binary
assets are uploaded to GitHub.
