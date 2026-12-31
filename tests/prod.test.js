"use strict";
/* v0.7.2 production-readiness tests: DB env variants, schema namespacing,
   Resend mail payload/provider selection, system-status booleans. */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const db = require("../lib/db");
const auth = require("../lib/auth");
const backend = require("../lib/backend");

let passed = 0;
async function t(name, fn) { await fn(); passed++; console.log("ok -", name); }

(async () => {
  await t("db env variants: pooled-first resolution, empty = unconfigured", () => {
    assert.strictEqual(db.resolveDatabaseUrl({}), null);
    assert.strictEqual(db.configured({ DATABASE_URL: "  " }), false);
    assert.deepStrictEqual(
      db.resolveDatabaseUrl({ POSTGRES_PRISMA_URL: "p", NEON_DATABASE_URL: "n" }),
      { url: "n", key: "NEON_DATABASE_URL" });
    assert.deepStrictEqual(
      db.resolveDatabaseUrl({ POSTGRES_URL: "pg", DATABASE_URL: "d" }),
      { url: "d", key: "DATABASE_URL" });
    assert.strictEqual(db.envKey({ POSTGRES_URL: "pg" }), "POSTGRES_URL");
    assert.strictEqual(db.envKey({}), null);
  });
  await t("migration SQL: devapatlaone schema, qualified tables, idempotent", () => {
    const sql = db.MIGRATION_SQL;
    assert.ok(sql.includes("CREATE SCHEMA IF NOT EXISTS devapatlaone"));
    for (const tbl of ["d1_users", "d1_otp_challenges", "d1_otp_rate", "d1_rider_access",
      "d1_categories", "d1_products", "d1_inventory", "d1_orders", "d1_order_items",
      "d1_outbox", "d1_delivery_zones", "d1_rider_locations", "d1_assignments"])
      assert.ok(sql.includes("devapatlaone." + tbl), tbl);
    assert.ok(!/CREATE TABLE IF NOT EXISTS d1_/.test(sql), "no unqualified CREATE TABLE");
    assert.ok(sql.includes("IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis')"),
      "PostGIS guarded");
    const fileSql = fs.readFileSync(path.join(__dirname, "..", "db", "schema.sql"), "utf8");
    assert.strictEqual(sql.trim(), fileSql.trim(), "lib/db.js mirrors db/schema.sql");
  });
  await t("runtime queries are schema-qualified (no bare d1_ tables)", () => {
    for (const f of ["lib/auth.js", "lib/backend.js", "lib/search.js", "lib/dispatch.js"]) {
      const src = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
      assert.ok(!/(FROM|INTO|UPDATE|JOIN)\s+d1_/.test(src), f);
    }
  });
  await t("mail provider selection: resend > smtp > none", () => {
    assert.strictEqual(auth.mailProvider({}), "none");
    assert.strictEqual(auth.mailProvider({ SMTP_HOST: "h", SMTP_USER: "u" }), "none");
    assert.strictEqual(auth.mailProvider(
      { SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASS: "p" }), "smtp");
    assert.strictEqual(auth.mailProvider(
      { RESEND_API_KEY: "k", SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASS: "p" }), "resend");
    assert.strictEqual(auth.makeMailer({}), null);
  });
  await t("resend payload + fetch call (mocked, no code in errors)", async () => {
    const payload = auth.resendPayload({}, "user@example.com", "123456");
    assert.strictEqual(payload.from, "DevapatlaOne <onboarding@resend.dev>");
    assert.deepStrictEqual(payload.to, ["user@example.com"]);
    assert.ok(payload.subject.includes("123456") && payload.text.includes("123456"));
    assert.strictEqual(auth.resendPayload({ MAIL_FROM: "Shop <otp@shop.example>" },
      "u@e.com", "000001").from, "Shop <otp@shop.example>");
    let seen = null;
    const mailer = auth.makeMailer({ RESEND_API_KEY: "test-key" }, async (url, opts) => {
      seen = { url, opts }; return { ok: true };
    });
    await mailer("user@example.com", "123456");
    assert.strictEqual(seen.url, "https://api.resend.com/emails");
    assert.strictEqual(seen.opts.method, "POST");
    assert.ok(seen.opts.headers.Authorization.startsWith("Bearer "));
    const failing = auth.makeMailer({ RESEND_API_KEY: "k" }, async () => ({ ok: false, status: 422 }));
    await assert.rejects(() => failing("u@e.com", "123456"),
      e => !String(e.message).includes("123456"));
  });
  await t("otp flow with resend mailer sends real code, generic response", async () => {
    const sent = [];
    const svc = auth.createAuthService({
      env: { NODE_ENV: "production", AUTH_SECRET: "s".repeat(32), RESEND_API_KEY: "k" },
      isProd: true, genOtp: () => "424242",
      mailer: async (email, otp) => { sent.push([email, otp]); },
    });
    const r = await svc.requestOtp("User@Example.com", "1.2.3.4");
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(sent, [["user@example.com", "424242"]]);
    assert.ok(!JSON.stringify(r.json).includes("424242"), "code never in response");
    assert.strictEqual(svc.mailProvider, "resend");
    assert.strictEqual(svc.authSecretConfigured, true);
  });
  await t("prod without AUTH_SECRET fails closed even with DB+mail env", async () => {
    const svc = auth.createAuthService({
      env: { NODE_ENV: "production", DATABASE_URL: "postgres://u:p@host/db",
        RESEND_API_KEY: "k" },
      isProd: true, store: auth.memoryStore(),
      mailer: async () => { throw new Error("must not send"); },
    });
    assert.strictEqual(svc.authSecretConfigured, false);
    const r = await svc.requestOtp("u@example.com", "1.2.3.4");
    assert.strictEqual(r.status, 503);
  });
  await t("system status booleans: db/mail/secret/google, no values leaked", async () => {
    const r = await backend.systemStatus({
      POSTGRES_URL: "postgres://u:secretpw@invalid-host.invalid/db",
      RESEND_API_KEY: "re_secretvalue", AUTH_SECRET: "topsecretvalue",
    });
    assert.strictEqual(r.json.version, "0.7.2");
    assert.strictEqual(r.json.databaseConfigured, true);
    assert.strictEqual(r.json.databaseEnvKey, "POSTGRES_URL");
    assert.strictEqual(r.json.databaseSchema, "devapatlaone");
    assert.strictEqual(r.json.mailProvider, "resend");
    assert.strictEqual(r.json.mailConfigured, true);
    assert.strictEqual(r.json.authSecretConfigured, true);
    assert.strictEqual(r.json.googleConfigured, false);
    const text = JSON.stringify(r.json);
    for (const leak of ["secretpw", "re_secretvalue", "topsecretvalue", "postgres://"])
      assert.ok(!text.includes(leak), "leaked " + leak);
    const bare = await backend.systemStatus({});
    assert.strictEqual(bare.json.databaseConfigured, false);
    assert.strictEqual(bare.json.mailProvider, "none");
    assert.strictEqual(bare.json.authSecretConfigured, false);
  });
  await t("api function count stays 1", () => {
    const files = fs.readdirSync(path.join(__dirname, "..", "api"));
    assert.deepStrictEqual(files, ["index.js"]);
  });
  console.log(`\n${passed} prod tests passed`);
})().catch(e => { console.error(e); process.exit(1); });
