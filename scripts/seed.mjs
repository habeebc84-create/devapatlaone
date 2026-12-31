/* Seed PostgreSQL with the DevapatlaOne catalogue (72 products, 8
   categories), inventory, and delivery zones — all inside schema
   `devapatlaone`. Normally NOT needed: the app auto-migrates + auto-seeds
   on first DB use (lib/db.js ensureReady). This script is for manual runs.
   Usage: DATABASE_URL=... node scripts/seed.mjs
   (POSTGRES_URL / NEON_DATABASE_URL / POSTGRES_PRISMA_URL also accepted.)
   The connection string comes from the environment only — never hard-code. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const db = require("../lib/db.js");

if (!db.configured()) {
  console.error("No database env set (DATABASE_URL / POSTGRES_URL / NEON_DATABASE_URL / POSTGRES_PRISMA_URL).");
  process.exit(1);
}
await db.ensureReady();
const counts = await db.query(
  `SELECT (SELECT count(*) FROM devapatlaone.d1_categories) AS categories,
          (SELECT count(*) FROM devapatlaone.d1_products) AS products,
          (SELECT count(*) FROM devapatlaone.d1_delivery_zones) AS zones`);
console.log("schema devapatlaone ready, seeded:", counts.rows[0]);
await db.getPool().end();
