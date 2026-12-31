/* Seed PostgreSQL with the DevapatlaOne catalogue (72 products, 8
   categories), inventory, and delivery zones.
   Usage: DATABASE_URL=postgres://... node scripts/seed.mjs
   DATABASE_URL comes from the environment only — never hard-code it.
   Idempotent (upserts). Run db/schema.sql first (this script also applies
   it, so a single command works on a fresh Neon/Supabase/local database). */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PRODUCTS, CATEGORIES, PRODUCT_IMG } = require("../app.js");
const { AREA_POINTS } = require("../lib/dispatch.js");

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Example (local docker):");
  console.error("  DATABASE_URL=postgres://devapatlaone:devapatlaone@localhost:5432/devapatlaone node scripts/seed.mjs");
  process.exit(1);
}
const { Pool } = require("pg");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2,
  ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false } });

const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
await pool.query(schema);
console.log("schema applied");

for (const [i, c] of CATEGORIES.entries()) {
  await pool.query(
    `INSERT INTO d1_categories (id, name, icon, bg, img, sort) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (id) DO UPDATE SET name=$2, icon=$3, bg=$4, img=$5, sort=$6`,
    [c.id, c.name, c.icon, c.bg, c.img, i]);
}
for (const p of PRODUCTS) {
  await pool.query(
    `INSERT INTO d1_products (id, category_id, name, unit, price, mrp, rating, veg, icon, img)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (id) DO UPDATE SET category_id=$2, name=$3, unit=$4, price=$5,
       mrp=$6, rating=$7, veg=$8, icon=$9, img=$10, active=true, updated_at=now()`,
    [p.id, p.cat, p.name, p.unit, p.price, p.mrp, p.rating, p.veg, p.icon, PRODUCT_IMG[p.id] || ""]);
  await pool.query(
    `INSERT INTO d1_inventory (product_id, stock) VALUES ($1,$2)
     ON CONFLICT (product_id) DO UPDATE SET stock=$2, updated_at=now()`,
    [p.id, p.stock]);
}
for (const z of AREA_POINTS) {
  const id = z.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await pool.query(
    `INSERT INTO d1_delivery_zones (id, name, eta_mins, center_lat, center_lng)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (id) DO UPDATE SET name=$2, eta_mins=$3, center_lat=$4, center_lng=$5`,
    [id, z.name, z.eta, z.lat, z.lng]);
}
/* PostGIS centres, when the extension is present. */
const { rows } = await pool.query(
  "SELECT 1 FROM pg_extension WHERE extname='postgis'");
if (rows.length) {
  await pool.query(
    `UPDATE d1_delivery_zones
        SET center = ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography
      WHERE center_lat IS NOT NULL`);
  console.log("PostGIS zone centres set");
} else {
  console.log("PostGIS not installed — run CREATE EXTENSION postgis; then re-run schema + seed for geo dispatch");
}
const counts = await pool.query(
  `SELECT (SELECT count(*) FROM d1_categories) AS categories,
          (SELECT count(*) FROM d1_products) AS products,
          (SELECT count(*) FROM d1_delivery_zones) AS zones`);
console.log("seeded:", counts.rows[0]);
await pool.end();
