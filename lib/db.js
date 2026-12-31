"use strict";
/* PostgreSQL access (pg / node-postgres, MIT, github.com/brianc/node-postgres).
   Optional: when no database env var is set every caller uses its labelled
   local/demo fallback instead. Neon free Postgres is the preferred hosted
   option (hosted service; Neon core is Apache-2.0, github.com/neondatabase/neon).
   @neondatabase/serverless (MIT) was evaluated 31 Dec 2026 and NOT adopted:
   this runs on Vercel Node functions where pg pooling + transactions work
   unchanged, so switching would be churn without clear benefit.

   v0.7.2 production-ready behaviour:
   - Env flexibility: DATABASE_URL, POSTGRES_URL, NEON_DATABASE_URL or
     POSTGRES_PRISMA_URL (Vercel Neon integration variants), pooled first.
   - ALL tables live in schema `devapatlaone` (qualified everywhere +
     search_path on the pool), so sharing an existing Neon DB with other
     projects cannot collide.
   - Auto-migrate idempotently on first DB use + auto-seed the 72-product
     catalogue when empty. No manual SQL step after env is set. */
const SCHEMA = "devapatlaone";
const DB_ENV_KEYS = ["DATABASE_URL", "POSTGRES_URL", "NEON_DATABASE_URL", "POSTGRES_PRISMA_URL"];
function resolveDatabaseUrl(env = process.env) {
  for (const key of DB_ENV_KEYS) {
    const url = String((env && env[key]) || "").trim();
    if (url) return { url, key };
  }
  return null;
}
const configured = (env = process.env) => Boolean(resolveDatabaseUrl(env));
const envKey = (env = process.env) => (resolveDatabaseUrl(env) || {}).key || null;

/* Mirror of db/schema.sql (kept in code so the Vercel function bundle
   always carries it). Idempotent; PostGIS parts are extension-guarded. */
const MIGRATION_SQL = `-- DevapatlaOne PostgreSQL schema (v6 backend stack; v0.7.2 namespaced).
-- ALL objects live in schema \`devapatlaone\` so this can share a Neon
-- database with other projects without collisions. The app applies this
-- automatically on first DB use (lib/db.js ensureReady) and auto-seeds
-- the 72-product catalogue when empty — no manual SQL step is needed.
-- Idempotent: safe to run repeatedly (IF NOT EXISTS everywhere).
-- Works on Neon / Supabase / local postgis-postgis docker.
--
-- PostGIS is OPTIONAL for this file to run: geography columns + GiST
-- indexes are added inside a DO block only when the postgis extension is
-- available. To enable dispatch geo queries, first run (once, as a user
-- allowed to create extensions — Neon/Supabase support this):
--   CREATE EXTENSION IF NOT EXISTS postgis;
-- then re-run this file. pg_trgm (search fallback) is enabled the same way.

CREATE SCHEMA IF NOT EXISTS devapatlaone;
SET search_path TO devapatlaone, public;
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pgcrypto unavailable (not required by the app)';
END $$;
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm unavailable; search falls back to ILIKE';
END $$;

-- ---------- users / roles (aligns with v5 auth tables) ----------
CREATE TABLE IF NOT EXISTS devapatlaone.d1_users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('admin', 'rider', 'customer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS devapatlaone.d1_otp_challenges (
  email TEXT PRIMARY KEY,
  otp_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  last_sent_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS devapatlaone.d1_otp_rate (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  ip TEXT NOT NULL,
  at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_otp_rate_at ON devapatlaone.d1_otp_rate (at);
-- Rider access granted by the ONE admin (v5). Email = rider's Google email.
CREATE TABLE IF NOT EXISTS devapatlaone.d1_rider_access (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  vehicle TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  granted_by TEXT NOT NULL DEFAULT '',
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- Customer invite-only access (v0.7.3): admin invites by email; only
-- invited/active customers may log in (OTP or Google) in production.
CREATE TABLE IF NOT EXISTS devapatlaone.d1_customer_access (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'invited'
    CHECK (status IN ('invited', 'active', 'deactivated')),
  invited_by TEXT NOT NULL DEFAULT '',
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_invite_sent_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- catalog (PostgreSQL catalog, Blinkit-style component 2) ----------
CREATE TABLE IF NOT EXISTS devapatlaone.d1_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '',
  bg TEXT NOT NULL DEFAULT '',
  img TEXT NOT NULL DEFAULT '',
  sort INT NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS devapatlaone.d1_products (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES devapatlaone.d1_categories (id),
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT '',
  price INT NOT NULL CHECK (price >= 0),       -- rupees, server-computed totals
  mrp INT NOT NULL CHECK (mrp >= price),
  rating NUMERIC(2,1) NOT NULL DEFAULT 0,
  veg BOOLEAN NOT NULL DEFAULT true,
  icon TEXT NOT NULL DEFAULT '',
  img TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_products_category ON devapatlaone.d1_products (category_id) WHERE active;
DO $$ BEGIN
  CREATE INDEX IF NOT EXISTS devapatlaone.d1_products_name_trgm
    ON devapatlaone.d1_products USING gin (lower(name) gin_trgm_ops);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm index skipped (extension unavailable)';
END $$;

-- ---------- inventory (cold layer source of truth, component 5) ----------
CREATE TABLE IF NOT EXISTS devapatlaone.d1_inventory (
  product_id TEXT PRIMARY KEY REFERENCES devapatlaone.d1_products (id),
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- orders (ACID, component 1) ----------
CREATE TABLE IF NOT EXISTS devapatlaone.d1_orders (
  id TEXT PRIMARY KEY,
  customer_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('confirmed','packing','rider_assigned','out_for_delivery',
                      'delivered','declined','cancelled')),
  rider_email TEXT,
  area TEXT NOT NULL DEFAULT '',
  address JSONB NOT NULL DEFAULT '{}'::jsonb,
  payment TEXT NOT NULL DEFAULT 'Cash on delivery',
  coupon TEXT NOT NULL DEFAULT '',
  subtotal INT NOT NULL CHECK (subtotal >= 0),
  coupon_discount INT NOT NULL DEFAULT 0,
  delivery_fee INT NOT NULL DEFAULT 0,
  handling_fee INT NOT NULL DEFAULT 0,
  total INT NOT NULL CHECK (total >= 0),
  savings INT NOT NULL DEFAULT 0,
  instructions TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_orders_customer ON devapatlaone.d1_orders (customer_email, created_at DESC);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_orders_rider ON devapatlaone.d1_orders (rider_email, created_at DESC);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_orders_status ON devapatlaone.d1_orders (status, created_at DESC);
CREATE TABLE IF NOT EXISTS devapatlaone.d1_order_items (
  order_id TEXT NOT NULL REFERENCES devapatlaone.d1_orders (id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  qty INT NOT NULL CHECK (qty > 0),
  price INT NOT NULL CHECK (price >= 0),
  mrp INT NOT NULL CHECK (mrp >= 0),
  PRIMARY KEY (order_id, product_id)
);

-- ---------- transactional outbox (CDC pattern, component 5) ----------
-- Written in the SAME transaction as the order/inventory change. A relay
-- (or Debezium reading the WAL — see docs/cdc.md) publishes these events
-- to Kafka/OpenSearch/cache invalidation later. Nothing here needs Kafka.
CREATE TABLE IF NOT EXISTS devapatlaone.d1_outbox (
  id BIGSERIAL PRIMARY KEY,
  aggregate TEXT NOT NULL,          -- e.g. 'order', 'inventory', 'rider_access'
  aggregate_id TEXT NOT NULL,
  event_type TEXT NOT NULL,         -- e.g. 'order.created', 'order.status_changed'
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_outbox_unpublished
  ON devapatlaone.d1_outbox (id) WHERE published_at IS NULL;

-- ---------- delivery zones / riders / assignments (dispatch, component 6) --
CREATE TABLE IF NOT EXISTS devapatlaone.d1_delivery_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  eta_mins INT NOT NULL DEFAULT 15,
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  active BOOLEAN NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS devapatlaone.d1_rider_locations (
  rider_email TEXT PRIMARY KEY,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS devapatlaone.d1_assignments (
  id BIGSERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES devapatlaone.d1_orders (id) ON DELETE CASCADE,
  rider_email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned','accepted','picked','delivered','declined')),
  distance_m INT,
  eta_mins INT,
  assigned_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS devapatlaone.d1_assignments_rider ON devapatlaone.d1_assignments (rider_email, created_at DESC);

-- ---------- PostGIS geography columns (guarded; optional) ----------
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    ALTER TABLE devapatlaone.d1_delivery_zones
      ADD COLUMN IF NOT EXISTS center geography(Point, 4326);
    ALTER TABLE devapatlaone.d1_delivery_zones
      ADD COLUMN IF NOT EXISTS boundary geography(Polygon, 4326);
    ALTER TABLE devapatlaone.d1_rider_locations
      ADD COLUMN IF NOT EXISTS location geography(Point, 4326);
    CREATE INDEX IF NOT EXISTS devapatlaone.d1_zones_center_gist
      ON devapatlaone.d1_delivery_zones USING gist (center);
    CREATE INDEX IF NOT EXISTS devapatlaone.d1_zones_boundary_gist
      ON devapatlaone.d1_delivery_zones USING gist (boundary);
    CREATE INDEX IF NOT EXISTS devapatlaone.d1_rider_locations_gist
      ON devapatlaone.d1_rider_locations USING gist (location);
  ELSE
    RAISE NOTICE 'PostGIS not installed: geography columns skipped. Run CREATE EXTENSION postgis; then re-run schema.sql';
  END IF;
END $$;`;

let pool = null, poolUrl = null, readyPromise = null, lastErrorCode = null;
function getPool(env = process.env) {
  const resolved = resolveDatabaseUrl(env);
  if (!resolved) return null;
  if (!pool || poolUrl !== resolved.url) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: resolved.url, max: 3,
      ssl: /localhost|127\.0\.0\.1/.test(resolved.url) ? false : { rejectUnauthorized: false } });
    pool.on("error", () => {}); // never crash the site on a DB blip
    poolUrl = resolved.url; readyPromise = null; postgisCache = null;
  }
  return pool;
}
async function seedIfEmpty(client) {
  const { rows } = await client.query("SELECT count(*)::int AS n FROM devapatlaone.d1_products");
  if (rows[0].n > 0) return false;
  const { PRODUCTS, CATEGORIES, PRODUCT_IMG } = require("../app.js");
  const { AREA_POINTS } = require("./dispatch.js");
  for (const [i, c] of CATEGORIES.entries())
    await client.query(
      `INSERT INTO devapatlaone.d1_categories (id, name, icon, bg, img, sort)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE
       SET name=$2, icon=$3, bg=$4, img=$5, sort=$6`,
      [c.id, c.name, c.icon, c.bg, c.img, i]);
  for (const p of PRODUCTS) {
    await client.query(
      `INSERT INTO devapatlaone.d1_products
         (id, category_id, name, unit, price, mrp, rating, veg, icon, img)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (id) DO UPDATE
       SET category_id=$2, name=$3, unit=$4, price=$5, mrp=$6, rating=$7,
           veg=$8, icon=$9, img=$10, active=true, updated_at=now()`,
      [p.id, p.cat, p.name, p.unit, p.price, p.mrp, p.rating, p.veg, p.icon, PRODUCT_IMG[p.id] || ""]);
    await client.query(
      `INSERT INTO devapatlaone.d1_inventory (product_id, stock) VALUES ($1,$2)
       ON CONFLICT (product_id) DO UPDATE SET stock=$2, updated_at=now()`,
      [p.id, p.stock]);
  }
  for (const z of AREA_POINTS) {
    const id = z.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    await client.query(
      `INSERT INTO devapatlaone.d1_delivery_zones (id, name, eta_mins, center_lat, center_lng)
       VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO UPDATE
       SET name=$2, eta_mins=$3, center_lat=$4, center_lng=$5`,
      [id, z.name, z.eta, z.lat, z.lng]);
  }
  return true;
}
/* First DB use: create schema/tables (idempotent) + seed catalogue if
   empty, in one transaction guarded by an advisory lock so concurrent
   cold starts cannot race. Memoized per process; failure clears the memo
   so the next request retries instead of caching a broken state. */
function ensureReady(env = process.env) {
  const p = getPool(env);
  if (!p) return Promise.reject(new Error("database not configured"));
  if (!readyPromise) {
    readyPromise = (async () => {
      const client = await p.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(hashtext('devapatlaone-migrate'))");
        await client.query(MIGRATION_SQL);
        await seedIfEmpty(client);
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        readyPromise = null;
        lastErrorCode = String((err && err.code) || "error").slice(0, 40);
        throw err;
      } finally { client.release(); }
    })();
  }
  return readyPromise;
}
async function query(text, params, env) {
  const p = getPool(env);
  if (!p) throw new Error("database not configured");
  await ensureReady(env);
  return p.query(text, params);
}
/* Run fn(client) inside one transaction (orders + stock + outbox). */
async function withTransaction(fn, env) {
  const p = getPool(env);
  if (!p) throw new Error("database not configured");
  await ensureReady(env);
  const client = await p.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL search_path TO devapatlaone, public");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally { client.release(); }
}
let postgisCache = null;
async function hasPostgis(env) {
  if (!getPool(env)) return false;
  if (postgisCache !== null) return postgisCache;
  try {
    const r = await query("SELECT 1 FROM pg_extension WHERE extname='postgis'", [], env);
    postgisCache = r.rows.length > 0;
  } catch { postgisCache = false; }
  return postgisCache;
}
async function ping(env) {
  if (!getPool(env)) return false;
  try { await query("SELECT 1", [], env); return true; } catch { return false; }
}
module.exports = { getPool, query, withTransaction, hasPostgis, ping, ensureReady,
  configured, envKey, resolveDatabaseUrl, DB_ENV_KEYS, SCHEMA, MIGRATION_SQL,
  lastErrorCode: () => lastErrorCode };
