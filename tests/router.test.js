"use strict";
/* Regression: Vercel Hobby allows max 12 Serverless Functions. The API must
   stay ONE catch-all function, and every pre-consolidation endpoint URL must
   keep routing (local path style + Vercel query.path style). */
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { ENDPOINTS, routePath, handler } = require("../lib/router");

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log("ok -", name); };
const at = async (name, fn) => { await fn(); passed++; console.log("ok -", name); };

const EXPECTED = [
  "/api/auth/request-otp", "/api/auth/verify-otp", "/api/auth/google",
  "/api/auth/demo-google", "/api/auth/config", "/api/auth/me",
  "/api/auth/logout", "/api/admin/customers",
    "/api/admin/riders", "/api/catalog", "/api/search",
  "/api/orders", "/api/orders/mine", "/api/admin/orders",
  "/api/rider/orders", "/api/dispatch/eta", "/api/system/status",
];

function apiFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? apiFiles(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

t("api/ has exactly one serverless function file (Hobby limit 12)", () => {
  const files = apiFiles(path.join(__dirname, "..", "api"))
    .map(f => path.relative(path.join(__dirname, ".."), f));
  assert.deepStrictEqual(files, [path.join("api", "index.js")]);
  assert.ok(files.length <= 12);
});

t("vercel.json rewrites /api/* to the single function (nested paths)", () => {
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "vercel.json"), "utf8"));
  assert.deepStrictEqual(v.rewrites, [{ source: "/api/:path*", destination: "/api/index.js?path=:path*" }]);
});

t("route table covers all 16 previous endpoints, no extras lost", () => {
  assert.deepStrictEqual([...ENDPOINTS].sort(), [...EXPECTED].sort());
});

t("routePath resolves local URLs, trailing slash and query strings", () => {
  for (const p of EXPECTED) {
    assert.strictEqual(routePath({ url: p }), p, p);
    assert.strictEqual(routePath({ url: p + "/" }), p, p + "/");
    assert.strictEqual(routePath({ url: p + "?q=milk&email=a%40b.c" }), p, p + "?…");
  }
});

t("routePath resolves Vercel catch-all query.path (array + string)", () => {
  assert.strictEqual(routePath({ url: "/api/[...path]?path=auth&path=config",
    query: { path: ["auth", "config"] } }), "/api/auth/config");
  assert.strictEqual(routePath({ url: "/api/[...path]?path=admin%2Friders",
    query: { path: "admin/riders" } }), "/api/admin/riders");
  assert.strictEqual(routePath({ url: "/api/search?q=tomto",
    query: { path: ["search"], q: "tomto" } }), "/api/search");
});

function mockRes() {
  return { statusCode: 0, headers: {}, body: "",
    setHeader(k, v) { this.headers[k] = v; },
    end(b) { this.body = b || ""; } };
}

(async () => {
  await at("unknown /api route -> 404 JSON, known config route -> 200", async () => {
    let res = mockRes();
    await handler({ url: "/api/nope", method: "GET", headers: {} }, res);
    assert.strictEqual(res.statusCode, 404);
    assert.strictEqual(JSON.parse(res.body).ok, false);
    res = mockRes();
    await handler({ url: "/api/auth/config", method: "GET", headers: {} }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(JSON.parse(res.body).ok, true);
  });
  await at("admin riders without session -> 401 (role check preserved)", async () => {
    const res = mockRes();
    await handler({ url: "/api/admin/riders",
    method: "GET", headers: {} }, res);
    assert.ok([401, 403].includes(res.statusCode), res.statusCode);
  });
  console.log(`\n${passed} tests passed`);
})().catch(err => { console.error(err); process.exit(1); });
