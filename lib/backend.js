"use strict";
/* v6 backend APIs: catalog / search / orders / dispatch / system status.
   Every endpoint works with ZERO services configured via honest labelled
   fallbacks (local catalogue, demo orders stay in the browser), and uses
   PostgreSQL / OpenSearch / Typesense / Valkey-Redis / PostGIS when the
   matching env vars are set. Prices and totals are ALWAYS recomputed
   server-side from the catalogue/database — never trusted from the client. */
const crypto = require("node:crypto");
const { PRODUCTS, CATEGORIES, PRODUCT_IMG, computeBill, clampQty, validPhone, validPincode } =
  require("../app.js");
const auth = require("./auth");
const db = require("./db");
const cacheLib = require("./cache");
const searchLib = require("./search");
const dispatch = require("./dispatch");
const { PHOTO_FALLBACK } = require("../photo-fallback.js");
/* Binary photos are not in the GitHub snapshot, so local assets/*.jpg paths
   404 on the live host. API consumers get the Pexels CDN URL instead. */
const cdnImg = img => (img && PHOTO_FALLBACK[img]) || img || "";

const localCatalog = () => ({
  categories: CATEGORIES.map(c => ({ ...c, img: cdnImg(c.img) })),
  products: PRODUCTS.map(p => ({ ...searchLib.publicProduct(p), img: cdnImg(PRODUCT_IMG[p.id]) })),
  source: "local-catalogue",
});
async function pgCatalog(env) {
  const cats = await db.query("SELECT * FROM devapatlaone.d1_categories ORDER BY sort, name", [], env);
  const prods = await db.query(
    `SELECT p.*, c.name AS category, COALESCE(i.stock,0) AS stock
       FROM devapatlaone.d1_products p JOIN devapatlaone.d1_categories c ON c.id = p.category_id
       LEFT JOIN devapatlaone.d1_inventory i ON i.product_id = p.id
      WHERE p.active ORDER BY p.id`, [], env);
  if (!prods.rows.length) throw new Error("catalog not seeded");
  return { categories: cats.rows.map(c => ({ id: c.id, name: c.name, icon: c.icon, bg: c.bg, img: cdnImg(c.img) })),
    products: prods.rows.map(r => { const p = searchLib.rowToProduct(r); return { ...p, img: cdnImg(p.img) }; }), source: "postgres" };
}
async function catalog(env = process.env) {
  const { value, cache } = await cacheLib.cached("d1:catalog:v2", 60, async () => {
    if (db.configured(env)) {
      try { return await pgCatalog(env); } catch { /* fall back below */ }
    }
    return localCatalog();
  });
  return { status: 200, json: { ok: true, ...value, cache } };
}
async function searchApi(q, env = process.env) {
  const query = String(q || "").trim().slice(0, 80);
  const { value, cache } = await cacheLib.cached(
    "d1:search:v2:" + query.toLowerCase(), 30,
    () => searchLib.search(query, { env, db }));
  const results = (value.results || []).map(p => ({ ...p, img: cdnImg(p.img) }));
  return { status: 200, json: { ok: true, q: query, ...value, results, cache } };
}

/* Pure order pricing from a price book — unit-tested. items: [{id, qty}]
   priceBook: Map id -> {price, mrp, stock, name}. Throws {status,error}. */
function priceOrder(items, coupon, priceBook) {
  if (!Array.isArray(items) || !items.length || items.length > 50)
    throw { status: 400, error: "Your cart is empty." };
  const lines = [];
  for (const raw of items) {
    const id = String(raw && raw.id || "");
    const entry = priceBook.get(id);
    if (!entry) throw { status: 400, error: "Unknown product in cart: " + id };
    const qty = clampQty(raw.qty, entry.stock);
    if (qty <= 0) throw { status: 409, error: entry.name + " is out of stock." };
    if (qty !== Math.floor(Number(raw.qty)))
      throw { status: 409, error: "Only " + entry.stock + " left of " + entry.name + "." };
    lines.push({ id, name: entry.name, qty, price: entry.price, mrp: entry.mrp });
  }
  const bill = computeBill(lines, coupon);
  return { lines, bill };
}
const localPriceBook = () => new Map(PRODUCTS.map(p =>
  [p.id, { price: p.price, mrp: p.mrp, stock: p.stock, name: p.name }]));

function orderId() {
  return "D1-" + crypto.randomBytes(4).toString("hex").toUpperCase();
}
async function createOrder(req, body = {}, env = process.env) {
  const user = await auth.service().freshUser(req);
  if (!user) return { status: 401, json: { ok: false, error: "Login required to place an order." } };
  const address = body.address || {};
  if (String(address.name || "").trim().length < 2 ||
      !validPhone(address.phone) || String(address.address || "").trim().length < 8 ||
      !validPincode(address.pincode))
    return { status: 400, json: { ok: false, error: "Enter a valid delivery address (name, 10-digit phone, address, 6-digit PIN)." } };
  const coupon = String(body.coupon || "").trim().toUpperCase().slice(0, 20);
  const payment = ["Cash on delivery"].includes(body.payment)
    ? body.payment : "Cash on delivery";

  if (!db.configured(env)) {
    /* Demo fallback: validate + price server-side, but the order itself
       stays in the browser (labelled). Nothing is persisted server-side. */
    try {
      const { lines, bill } = priceOrder(body.items, coupon, localPriceBook());
      return { status: 200, json: { ok: true, persisted: false, source: "demo-local",
        note: "Database not configured — demo order stays in your browser.",
        order: { id: orderId(), email: user.email, items: lines, total: bill.grandTotal,
          savings: bill.savings, bill } } };
    } catch (e) { return { status: e.status || 400, json: { ok: false, error: e.error } }; }
  }

  /* PostgreSQL path: one ACID transaction — lock inventory rows, recompute
     prices from DB, decrement stock, insert order+items+outbox event. */
  try {
    const order = await db.withTransaction(async client => {
      const ids = (body.items || []).map(i => String(i && i.id || ""));
      const rows = await client.query(
        `SELECT p.id, p.name, p.price, p.mrp, COALESCE(i.stock,0) AS stock
           FROM devapatlaone.d1_products p LEFT JOIN devapatlaone.d1_inventory i ON i.product_id = p.id
          WHERE p.id = ANY($1) AND p.active FOR UPDATE OF p`, [ids]);
      const book = new Map(rows.rows.map(r =>
        [r.id, { price: r.price, mrp: r.mrp, stock: r.stock, name: r.name }]));
      const { lines, bill } = priceOrder(body.items, coupon, book);
      const id = orderId();
      await client.query(
        `INSERT INTO devapatlaone.d1_orders (id, customer_email, status, area, address, payment, coupon,
           subtotal, coupon_discount, delivery_fee, handling_fee, total, savings, instructions)
         VALUES ($1,$2,'confirmed',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [id, user.email, String(body.area || "").slice(0, 80),
         JSON.stringify(address), payment, coupon, bill.subtotal, bill.couponDiscount,
         bill.deliveryFee, bill.handlingFee, bill.grandTotal, bill.savings,
         String(body.instructions || "").slice(0, 200)]);
      for (const line of lines) {
        await client.query(
          `INSERT INTO devapatlaone.d1_order_items (order_id, product_id, name, qty, price, mrp)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [id, line.id, line.name, line.qty, line.price, line.mrp]);
        const upd = await client.query(
          `UPDATE devapatlaone.d1_inventory SET stock = stock - $2, updated_at = now()
            WHERE product_id = $1 AND stock >= $2`, [line.id, line.qty]);
        if (!upd.rowCount) throw { status: 409, error: line.name + " just went out of stock." };
      }
      await client.query(
        `INSERT INTO devapatlaone.d1_outbox (aggregate, aggregate_id, event_type, payload)
         VALUES ('order', $1, 'order.created', $2)`,
        [id, JSON.stringify({ orderId: id, email: user.email, total: bill.grandTotal,
          items: lines.map(l => ({ id: l.id, qty: l.qty })) })]);
      return { id, email: user.email, items: lines, total: bill.grandTotal,
        savings: bill.savings, bill, status: "confirmed" };
    }, env);
    await cacheLib.invalidateCatalog();
    return { status: 201, json: { ok: true, persisted: true, source: "postgres", order } };
  } catch (e) {
    if (e && e.status) return { status: e.status, json: { ok: false, error: e.error } };
    return { status: 502, json: { ok: false, error: "Order service unavailable. Please try again." } };
  }
}

async function listOrders(where, params, env) {
  const orders = await db.query(
    `SELECT * FROM devapatlaone.d1_orders WHERE ${where} ORDER BY created_at DESC LIMIT 100`, params, env);
  const ids = orders.rows.map(o => o.id);
  const items = ids.length ? await db.query(
    "SELECT * FROM devapatlaone.d1_order_items WHERE order_id = ANY($1)", [ids], env) : { rows: [] };
  return orders.rows.map(o => ({ id: o.id, email: o.customer_email, status: o.status,
    riderEmail: o.rider_email, area: o.area, address: o.address, payment: o.payment,
    total: o.total, savings: o.savings, createdAt: o.created_at,
    items: items.rows.filter(i => i.order_id === o.id)
      .map(i => ({ id: i.product_id, name: i.name, qty: i.qty, price: i.price })) }));
}
async function myOrders(req, env = process.env) {
  const user = await auth.service().freshUser(req);
  if (!user) return { status: 401, json: { ok: false, error: "Login required." } };
  if (!db.configured(env))
    return { status: 200, json: { ok: true, orders: [], source: "demo-local",
      note: "Database not configured — demo orders live in your browser." } };
  try {
    return { status: 200, json: { ok: true, source: "postgres",
      orders: await listOrders("customer_email = $1", [user.email], env) } };
  } catch { return { status: 502, json: { ok: false, error: "Order service unavailable." } }; }
}
async function adminOrders(req, body, env = process.env) {
  const { error } = await auth.service().requireAdmin(req);
  if (error) return error;
  if (!db.configured(env))
    return { status: 200, json: { ok: true, orders: [], source: "demo-local",
      note: "Database not configured — admin sees browser demo orders in the panel." } };
  try {
    if (body && body.orderId && (body.status || body.riderEmail !== undefined)) {
      const status = body.status;
      if (status && !["confirmed","packing","rider_assigned","out_for_delivery","delivered","declined","cancelled"].includes(status))
        return { status: 400, json: { ok: false, error: "Invalid order status." } };
      await db.withTransaction(async client => {
        await client.query(
          `UPDATE devapatlaone.d1_orders SET status = COALESCE($2, status),
             rider_email = CASE WHEN $3::text IS NULL THEN rider_email ELSE NULLIF($3,'') END,
             updated_at = now() WHERE id = $1`,
          [String(body.orderId), status || null,
           body.riderEmail === undefined ? null : String(body.riderEmail).toLowerCase()]);
        if (body.riderEmail) {
          await client.query(
            `INSERT INTO devapatlaone.d1_assignments (order_id, rider_email, status, assigned_by)
             VALUES ($1,$2,'assigned',$3)`,
            [String(body.orderId), String(body.riderEmail).toLowerCase(),
             auth.service().adminEmail]);
        }
        await client.query(
          `INSERT INTO devapatlaone.d1_outbox (aggregate, aggregate_id, event_type, payload)
           VALUES ('order', $1, 'order.status_changed', $2)`,
          [String(body.orderId), JSON.stringify({ status: status || null,
            riderEmail: body.riderEmail || null })]);
      }, env);
    }
    return { status: 200, json: { ok: true, source: "postgres",
      orders: await listOrders("TRUE", [], env) } };
  } catch { return { status: 502, json: { ok: false, error: "Order service unavailable." } }; }
}
async function riderOrders(req, body, env = process.env) {
  const user = await auth.service().freshUser(req);
  if (!user) return { status: 401, json: { ok: false, error: "Login required." } };
  if (user.role !== "rider" && user.role !== "admin")
    return { status: 403, json: { ok: false, error: "No rider access — ask admin to grant access to your Google email." } };
  if (!db.configured(env))
    return { status: 200, json: { ok: true, orders: [], source: "demo-local",
      note: "Database not configured — rider sees browser demo assignments in the dashboard." } };
  try {
    if (body && body.orderId && body.status) {
      const map = { accepted: "rider_assigned", picked: "out_for_delivery",
        delivered: "delivered", declined: "declined" };
      if (!map[body.status])
        return { status: 400, json: { ok: false, error: "Invalid delivery status." } };
      await db.withTransaction(async client => {
        const upd = await client.query(
          `UPDATE devapatlaone.d1_orders SET status = $2, updated_at = now()
            WHERE id = $1 AND (rider_email = $3 OR $4)`,
          [String(body.orderId), map[body.status], user.email, user.role === "admin"]);
        if (!upd.rowCount) throw { status: 404, error: "Order not assigned to you." };
        await client.query(
          `INSERT INTO devapatlaone.d1_outbox (aggregate, aggregate_id, event_type, payload)
           VALUES ('order', $1, 'order.delivery_status', $2)`,
          [String(body.orderId), JSON.stringify({ deliveryStatus: body.status, rider: user.email })]);
      }, env);
    }
    return { status: 200, json: { ok: true, source: "postgres",
      orders: await listOrders(user.role === "admin" ? "rider_email IS NOT NULL" : "rider_email = $1",
        user.role === "admin" ? [] : [user.email], env) } };
  } catch (e) {
    if (e && e.status) return { status: e.status, json: { ok: false, error: e.error } };
    return { status: 502, json: { ok: false, error: "Order service unavailable." } };
  }
}

async function dispatchEta(query, env = process.env) {
  const { value, cache } = await cacheLib.cached(
    "d1:eta:" + JSON.stringify(query), 60,
    () => dispatch.eta(query.area, { env, db,
      lat: query.lat != null ? Number(query.lat) : null,
      lng: query.lng != null ? Number(query.lng) : null }));
  return { status: 200, json: { ok: true, ...value, cache } };
}

async function systemStatus(env = process.env) {
  const svc = env === process.env ? auth.service() : auth.createAuthService({ env });
  const pgConfigured = db.configured(env);
  const pgUp = pgConfigured ? await db.ping(env) : false;
  const postgis = pgUp ? await db.hasPostgis(env) : false;
  const components = [
    { name: "PostgreSQL (orders/catalog/inventory)",
      mode: pgConfigured ? (pgUp ? "postgres" : "postgres-unreachable") : "fallback-local",
      detail: pgConfigured
        ? db.envKey(env) + " set (schema devapatlaone, auto-migrate+seed)" + (pgUp ? ", reachable" : ", NOT reachable — fallbacks active")
        : "No database env (DATABASE_URL/POSTGRES_URL/NEON_DATABASE_URL/POSTGRES_PRISMA_URL) — local catalogue + browser demo orders (Neon free preferred)" },
    { name: "Search (OpenSearch/Typesense/pg_trgm)",
      mode: searchLib.searchMode(env),
      detail: env.OPENSEARCH_URL ? "OPENSEARCH_URL set (Apache-2.0, self-host)"
        : env.TYPESENSE_URL ? "TYPESENSE_URL set (server GPL-3.0)"
        : pgConfigured ? "Postgres pg_trgm typo-tolerant search"
        : "Local catalogue typo-tolerant search" },
    { name: "Hot cache (Valkey/Redis/Upstash)",
      mode: cacheLib.cache().kind,
      detail: cacheLib.cache().kind === "memory"
        ? "In-memory TTL cache (set UPSTASH_REDIS_REST_* or REDIS_URL for Valkey/Redis)"
        : "External hot layer configured" },
    { name: "Dispatch geo (PostGIS)",
      mode: postgis ? "postgis" : "fallback-haversine",
      detail: postgis ? "ST_Contains/ST_Distance zone ETA"
        : "Haversine ETA over demo areas (CREATE EXTENSION postgis to enable)" },
    { name: "Google auth (admin/riders)",
      mode: svc.googleEnabled ? "google" : (svc.demoGoogle ? "demo-google" : "not-configured"),
      detail: svc.googleEnabled ? "GOOGLE_CLIENT_ID set; one admin email only"
        : svc.demoGoogle ? "Local demo simulation; real Google needs GOOGLE_CLIENT_ID"
        : "GOOGLE_CLIENT_ID unset — Google login fails closed" },
    { name: "Email OTP (customers)",
      mode: svc.mailConfigured ? svc.mailProvider : (svc.demoOtp ? "demo-otp" : "not-configured"),
      detail: svc.mailProvider === "resend" ? "Resend HTTPS API configured (RESEND_API_KEY set)"
        : svc.mailProvider === "smtp" ? "SMTP configured (Nodemailer)"
        : svc.demoOtp ? "Demo OTP on screen (local only)"
        : "No mail provider — set RESEND_API_KEY or SMTP_* (OTP fails closed)" },
    { name: "Auth secret (OTP hashing + sessions)",
      mode: svc.authSecretConfigured ? "configured" : "not-configured",
      detail: svc.authSecretConfigured ? "AUTH_SECRET set" : "AUTH_SECRET unset — production login fails closed" },
    { name: "CDC (Debezium -> Kafka -> lakehouse)",
      mode: "docs-only",
      detail: "Transactional outbox table ready; Debezium/Kafka profile in docker-compose, not running" },
  ];
  return { status: 200, json: { ok: true, version: "0.7.23",
    checkedAt: new Date().toISOString(),
    databaseConfigured: pgConfigured, databaseEnvKey: db.envKey(env),
    databaseReachable: pgUp, schemaReady: pgUp, databaseSchema: db.SCHEMA,
    databaseErrorCode: pgConfigured && !pgUp ? db.lastErrorCode() : null,
    inviteOnly: svc.inviteOnly, customerLogin: "admin-added", accountAccess: "admin-only",
    mailProvider: svc.mailProvider, mailConfigured: svc.mailConfigured,
    authSecretConfigured: svc.authSecretConfigured,
    googleConfigured: svc.googleEnabled, components } };
}

/* HTTP handler factory (Vercel files + local server share this). */
const handler = fn => async (req, res) => {
  try {
    const url = new URL(req.url || "", "http://localhost");
    const q = Object.fromEntries(url.searchParams);
    let result;
    if (fn === "catalog") result = await catalog();
    else if (fn === "search") result = await searchApi(q.q);
    else if (fn === "dispatch-eta") result = await dispatchEta(q);
    else if (fn === "system-status") result = await systemStatus();
    else if (fn === "orders-mine") result = await myOrders(req);
    else if (fn === "orders") {
      if (req.method !== "POST")
        return auth.send(res, { status: 405, json: { ok: false, error: "Method not allowed." } });
      result = await createOrder(req, await auth.readBody(req));
    } else if (fn === "admin-orders" || fn === "rider-orders") {
      const body = req.method === "POST" ? await auth.readBody(req) : null;
      result = fn === "admin-orders" ? await adminOrders(req, body) : await riderOrders(req, body);
    } else result = { status: 404, json: { ok: false, error: "Not found." } };
    return auth.send(res, result);
  } catch (err) {
    return auth.send(res, { status: err.status || 500,
      json: { ok: false, error: err.status === 413 ? "Request too large." : "Something went wrong. Please try again." } });
  }
};

module.exports = { catalog, searchApi, createOrder, myOrders, adminOrders, riderOrders,
  dispatchEta, systemStatus, priceOrder, localCatalog, handler };
