"use strict";
/* Hot layer adapter (Blinkit-style component 4: Redis hot layer).
   Licence note: Redis 7.4+ is RSALv2/SSPL (source-available, not OSI);
   Redis 8 adds AGPLv3 as an option. Valkey (the Linux Foundation fork)
   stays BSD-3-Clause — that is what docker-compose runs locally.
   Client: ioredis (MIT) for REDIS_URL (Valkey/Redis), or Upstash Redis
   REST via fetch (free tier, serverless-friendly on Vercel — preferred
   hosted option). No config -> in-memory cache with TTL (demo fallback). */

function memoryCache() {
  const map = new Map();
  return {
    kind: "memory",
    async get(key) {
      const hit = map.get(key);
      if (!hit) return null;
      if (hit.exp < Date.now()) { map.delete(key); return null; }
      return hit.value;
    },
    async set(key, value, ttlSeconds = 60) {
      map.set(key, { value, exp: Date.now() + ttlSeconds * 1000 });
    },
    async del(...keys) { keys.forEach(k => map.delete(k)); },
    async delPrefix(prefix) {
      for (const k of map.keys()) if (k.startsWith(prefix)) map.delete(k);
    },
  };
}

function upstashCache(env, fetchFn) {
  const base = String(env.UPSTASH_REDIS_REST_URL).replace(/\/$/, "");
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const call = async cmd => {
    const res = await fetchFn(base, { method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmd) });
    if (!res.ok) throw new Error("upstash " + res.status);
    return (await res.json()).result;
  };
  return {
    kind: "upstash-redis-rest",
    async get(key) { const v = await call(["GET", key]); return v == null ? null : JSON.parse(v); },
    async set(key, value, ttlSeconds = 60) {
      await call(["SET", key, JSON.stringify(value), "EX", String(ttlSeconds)]);
    },
    async del(...keys) { if (keys.length) await call(["DEL", ...keys]); },
    async delPrefix(prefix) {
      const keys = await call(["KEYS", prefix + "*"]);
      if (keys && keys.length) await call(["DEL", ...keys]);
    },
  };
}

function redisCache(env) {
  const Redis = require("ioredis"); // MIT
  const client = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1,
    enableOfflineQueue: false, lazyConnect: true });
  client.on("error", () => {}); // cache failure must never break the site
  const ready = () => client.status === "ready" || client.connect().catch(() => {});
  return {
    kind: "valkey-redis",
    async get(key) { await ready(); const v = await client.get(key); return v == null ? null : JSON.parse(v); },
    async set(key, value, ttlSeconds = 60) {
      await ready(); await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
    },
    async del(...keys) { if (keys.length) { await ready(); await client.del(...keys); } },
    async delPrefix(prefix) {
      await ready();
      const keys = await client.keys(prefix + "*");
      if (keys.length) await client.del(...keys);
    },
  };
}

let shared = null;
function createCache(env = process.env, fetchFn = globalThis.fetch) {
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)
    return upstashCache(env, fetchFn);
  if (env.REDIS_URL) return redisCache(env);
  return memoryCache();
}
function cache() { return (shared ||= createCache()); }
/* Cache-aside helper: failures degrade to computing the value directly. */
async function cached(key, ttlSeconds, compute) {
  const c = cache();
  try {
    const hit = await c.get(key);
    if (hit !== null && hit !== undefined) return { value: hit, cache: c.kind + ":hit" };
  } catch { /* fall through */ }
  const value = await compute();
  try { await c.set(key, value, ttlSeconds); } catch { /* ignore */ }
  return { value, cache: c.kind + ":miss" };
}
async function invalidateCatalog() {
  try { await cache().delPrefix("d1:catalog"); await cache().delPrefix("d1:search"); }
  catch { /* ignore */ }
}
module.exports = { createCache, cache, cached, invalidateCatalog, memoryCache };
