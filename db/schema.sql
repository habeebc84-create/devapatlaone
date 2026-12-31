-- DevapatlaOne PostgreSQL schema (v6 backend stack; v0.7.2 namespaced).
-- ALL objects live in schema `devapatlaone` so this can share a Neon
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
END $$;
