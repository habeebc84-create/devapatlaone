"use strict";
/* PostgreSQL access (pg / node-postgres, MIT). Optional: when DATABASE_URL
   is unset every caller uses its labelled local/demo fallback instead.
   Neon free Postgres is the preferred hosted option (Supabase free projects
   are already used); both support PostGIS + pg_trgm. */
let pool = null;
function getPool(env = process.env) {
  if (!env.DATABASE_URL) return null;
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: env.DATABASE_URL, max: 3,
      ssl: /localhost|127\.0\.0\.1/.test(env.DATABASE_URL) ? false : { rejectUnauthorized: false } });
    pool.on("error", () => {}); // never crash the site on a DB blip
  }
  return pool;
}
async function query(text, params, env) {
  const p = getPool(env);
  if (!p) throw new Error("DATABASE_URL not configured");
  return p.query(text, params);
}
/* Run fn(client) inside one transaction (orders + stock + outbox). */
async function withTransaction(fn, env) {
  const p = getPool(env);
  if (!p) throw new Error("DATABASE_URL not configured");
  const client = await p.connect();
  try {
    await client.query("BEGIN");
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
module.exports = { getPool, query, withTransaction, hasPostgis, ping,
  configured: (env = process.env) => Boolean(env.DATABASE_URL) };
