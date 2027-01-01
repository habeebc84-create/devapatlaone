"use strict";
/* v6 backend tests — all run with ZERO external services configured
   (fallbacks), exactly like the free preview. Live Postgres/OpenSearch/
   Valkey paths are covered by docker-compose + seed/index scripts. */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const backend = require("../lib/backend");
const cacheLib = require("../lib/cache");
const searchLib = require("../lib/search");
const dispatch = require("../lib/dispatch");
const auth = require("../lib/auth");

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log("ok -", name); };
const root = path.join(__dirname, "..");

(async () => {
  await t("schema.sql exists, idempotent markers, outbox + PostGIS guard", async () => {
    const sql = fs.readFileSync(path.join(root, "db/schema.sql"), "utf8");
    for (const table of ["d1_categories", "d1_products", "d1_inventory", "d1_orders",
        "d1_order_items", "d1_outbox", "d1_rider_access", "d1_delivery_zones",
        "d1_rider_locations", "d1_assignments"])
      assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS devapatlaone.${table}`), table);
    assert.ok(sql.includes("pg_extension WHERE extname = 'postgis'"), "postgis guard");
    assert.ok(sql.includes("geography(Point, 4326)"), "geography column");
    assert.ok(sql.includes("USING gist"), "GiST index");
    assert.ok(!/DROP TABLE/i.test(sql), "no destructive statements");
  });
  await t("docker-compose + scripts exist, cdc profile optional", async () => {
    const compose = fs.readFileSync(path.join(root, "docker-compose.yml"), "utf8");
    for (const svc of ["postgis/postgis", "valkey/valkey", "opensearchproject/opensearch",
        'profiles: ["cdc"]', "DISABLE_SECURITY_PLUGIN"])
      assert.ok(compose.includes(svc), svc);
    assert.ok(fs.existsSync(path.join(root, "scripts/seed.mjs")));
    assert.ok(fs.existsSync(path.join(root, "scripts/index-search.mjs")));
  });
  await t("catalog fallback: 72 products, 8 categories, labelled source", async () => {
    const r = await backend.catalog({});
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.products.length, 72);
    assert.strictEqual(r.json.categories.length, 8);
    assert.strictEqual(r.json.source, "local-catalogue");
  });
  await t("search fallback: exact + typo tolerant", async () => {
    const exact = await searchLib.search("milk", { env: {} });
    assert.strictEqual(exact.source, "local-catalogue");
    assert.ok(exact.results.some(p => /milk/i.test(p.name)));
    const typo = await searchLib.search("tomto", { env: {} }); // tomato, missing a
    assert.ok(typo.results.some(p => /tomato/i.test(p.name)), JSON.stringify(typo.results.map(p => p.name)));
    const typo2 = await searchLib.search("bananna", { env: {} });
    assert.ok(typo2.results.some(p => /banana/i.test(p.name)));
    assert.deepStrictEqual((await searchLib.search("", { env: {} })).results, []);
  });
  await t("priceOrder recomputes from price book, rejects bad carts", async () => {
    const book = new Map([["p1", { price: 28, mrp: 45, stock: 40, name: "Tomato" }],
      ["p2", { price: 42, mrp: 60, stock: 0, name: "Banana" }]]);
    const { lines, bill } = backend.priceOrder([{ id: "p1", qty: 2 }], "", book);
    assert.strictEqual(lines[0].price, 28);
    assert.strictEqual(bill.subtotal, 56);
    assert.throws(() => backend.priceOrder([], "", book), e => e.status === 400);
    assert.throws(() => backend.priceOrder([{ id: "nope", qty: 1 }], "", book), e => e.status === 400);
    assert.throws(() => backend.priceOrder([{ id: "p2", qty: 1 }], "", book), e => e.status === 409);
    assert.throws(() => backend.priceOrder([{ id: "p1", qty: 99 }], "", book), e => e.status === 409);
  });
  await t("orders API: auth required, address validated, demo fallback labelled", async () => {
    const guest = await backend.createOrder({ headers: {} },
      { items: [{ id: "p1", qty: 1 }], address: {} }, {});
    assert.strictEqual(guest.status, 401);
    // demo-google customer session via the real auth service (local demo)
    const svc = auth.service();
    const adminLogin = await svc.demoGoogleLogin("ch4225519@gmail.com", "Admin");
    await svc.adminInviteCustomer(
      { headers: { cookie: adminLogin.headers["Set-Cookie"].split(";")[0] } },
      { email: "demo.customer@example.com" });
    const login = await svc.demoGoogleLogin("demo.customer@example.com");
    const req = { headers: { cookie: login.headers["Set-Cookie"].split(";")[0] } };
    const badAddr = await backend.createOrder(req,
      { items: [{ id: "p1", qty: 1 }], address: { name: "A" } }, {});
    assert.strictEqual(badAddr.status, 400);
    const ok = await backend.createOrder(req, { items: [{ id: "p1", qty: 2 }],
      coupon: "FIRST50",
      address: { name: "Test User", phone: "9876543210",
        address: "1 Main Road, Devapatla", pincode: "516001" } }, {});
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.json.persisted, false);
    assert.strictEqual(ok.json.source, "demo-local");
    assert.strictEqual(ok.json.order.items[0].price, 28); // server price, not client
    const mine = await backend.myOrders(req, {});
    assert.strictEqual(mine.json.source, "demo-local");
    const rider = await backend.riderOrders(req, null, {});
    assert.strictEqual(rider.status, 403); // customer has no rider access
    const adminList = await backend.adminOrders(req, null, {});
    assert.strictEqual(adminList.status, 403);
  });
  await t("cache fallback: TTL expiry + prefix invalidation", async () => {
    const c = cacheLib.memoryCache();
    await c.set("d1:catalog:v1", { a: 1 }, 60);
    assert.deepStrictEqual(await c.get("d1:catalog:v1"), { a: 1 });
    await c.set("d1:search:milk", [1], 0); // expires immediately-ish
    await new Promise(r => setTimeout(r, 5));
    assert.strictEqual(await c.get("d1:search:milk"), null);
    await c.set("d1:search:rice", [2], 60);
    await c.delPrefix("d1:search");
    assert.strictEqual(await c.get("d1:search:rice"), null);
    assert.deepStrictEqual(await c.get("d1:catalog:v1"), { a: 1 });
    assert.strictEqual(cacheLib.createCache({}).kind, "memory");
    assert.strictEqual(cacheLib.createCache(
      { UPSTASH_REDIS_REST_URL: "https://x.example", UPSTASH_REDIS_REST_TOKEN: "t" }).kind,
      "upstash-redis-rest");
  });
  await t("dispatch fallback: haversine ETA, nearest zone, honest source", async () => {
    const eta = await dispatch.eta("Devapatla Main Road", { env: {} });
    assert.strictEqual(eta.source, "fallback-haversine");
    assert.strictEqual(eta.etaMins, 12);
    assert.ok(eta.distanceM >= 0 && eta.modelEtaMins >= 8);
    const near = dispatch.nearestZoneFallback(14.0250, 78.6180);
    assert.strictEqual(near.area, "Devapatla Bus Stand Area");
    assert.strictEqual(dispatch.haversineM({ lat: 14, lng: 78 }, { lat: 14, lng: 78 }), 0);
    const api = await backend.dispatchEta({ area: "Temple Street, Devapatla" }, {});
    assert.strictEqual(api.json.source, "fallback-haversine");
    assert.strictEqual(api.json.etaMins, 16);
  });
  await t("system status shape: components, modes, no secret values", async () => {
    const r = await backend.systemStatus({});
    assert.strictEqual(r.status, 200);
    assert.ok(Array.isArray(r.json.components) && r.json.components.length >= 6);
    for (const c of r.json.components) {
      assert.ok(c.name && c.mode && c.detail, JSON.stringify(c));
    }
    const text = JSON.stringify(r.json);
    assert.ok(!/postgres:\/\/|redis:\/\/|Bearer/i.test(text), "no connection strings leaked");
    assert.ok(r.json.components.some(c => c.mode === "fallback-local"));
    assert.ok(r.json.components.some(c => c.mode === "docs-only")); // CDC honest
  });
  console.log(`\n${passed} backend tests passed`);
})().catch(e => { console.error(e); process.exit(1); });
