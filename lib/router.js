"use strict";
/* Single-function API router.
   Vercel Hobby allows max 12 Serverless Functions per deployment; this app
   previously shipped 16 files under api/ and the deploy failed. Now ONE
   single function (api/index.js + vercel.json rewrite) routes every /api/* URL to the same
   handlers in lib/auth.js + lib/backend.js, so endpoint URLs, methods,
   auth/role checks and response shapes are unchanged. The local server
   (server.js) uses this exact router too. */
const auth = require("./auth");
const backend = require("./backend");

const ROUTES = {
  "/api/auth/request-otp": auth.handler("request-otp"),
  "/api/auth/verify-otp": auth.handler("verify-otp"),
  "/api/auth/google": auth.handler("google"),
  "/api/auth/demo-google": auth.handler("demo-google"),
  "/api/auth/config": auth.handler("config"),
  "/api/auth/me": auth.handler("me"),
  "/api/auth/logout": auth.handler("logout"),
  "/api/admin/riders": auth.handler("admin-riders"),
  "/api/admin/customers": auth.handler("admin-customers"),
  "/api/catalog": backend.handler("catalog"),
  "/api/search": backend.handler("search"),
  "/api/orders": backend.handler("orders"),
  "/api/orders/mine": backend.handler("orders-mine"),
  "/api/admin/orders": backend.handler("admin-orders"),
  "/api/rider/orders": backend.handler("rider-orders"),
  "/api/dispatch/eta": backend.handler("dispatch-eta"),
  "/api/system/status": backend.handler("system-status"),
};

/* Resolve the public /api/... pathname for a request. On Vercel the
   catch-all segment arrives as req.query.path (array or string) and req.url
   may carry it too; locally req.url is the real path. Prefer whichever
   yields a known route. */
function routePath(req) {
  const candidates = [];
  const q = req && req.query && req.query.path;
  if (Array.isArray(q) && q.length) candidates.push("/api/" + q.join("/"));
  else if (typeof q === "string" && q) candidates.push("/api/" + q.replace(/^\/+/, ""));
  try {
    const pathname = new URL((req && req.url) || "", "http://localhost").pathname;
    candidates.push(decodeURIComponent(pathname));
    const qs = new URL((req && req.url) || "", "http://localhost").searchParams.get("path");
    if (qs) candidates.push("/api/" + qs.replace(/^\/+/, ""));
  } catch { /* fall through */ }
  for (let c of candidates) {
    c = c.replace(/\/+$/, "") || "/";
    if (ROUTES[c]) return c;
  }
  return (candidates[0] || "").replace(/\/+$/, "") || "/";
}

async function handler(req, res) {
  const fn = ROUTES[routePath(req)];
  if (!fn) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    return res.end(JSON.stringify({ ok: false, error: "Not found." }));
  }
  return fn(req, res);
}

module.exports = { ROUTES, routePath, handler, ENDPOINTS: Object.keys(ROUTES) };
