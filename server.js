"use strict";
/* Local dev server: serves the static site + the same /api/auth handlers
   that Vercel runs as serverless functions. Usage: npm start (port 8000). */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

// Tiny .env loader for local runs (real deployments set vars in the host UI).
try {
  for (const line of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch { /* no .env — demo mode */ }

const { handler } = require("./lib/auth");
const backend = require("./lib/backend");
const api = {
  "/api/auth/request-otp": handler("request-otp"),
  "/api/auth/verify-otp": handler("verify-otp"),
  "/api/auth/google": handler("google"),
  "/api/auth/demo-google": handler("demo-google"),
  "/api/auth/config": handler("config"),
  "/api/auth/me": handler("me"),
  "/api/auth/logout": handler("logout"),
  "/api/admin/riders": handler("admin-riders"),
  "/api/catalog": backend.handler("catalog"),
  "/api/search": backend.handler("search"),
  "/api/orders": backend.handler("orders"),
  "/api/orders/mine": backend.handler("orders-mine"),
  "/api/admin/orders": backend.handler("admin-orders"),
  "/api/rider/orders": backend.handler("rider-orders"),
  "/api/dispatch/eta": backend.handler("dispatch-eta"),
  "/api/system/status": backend.handler("system-status"),
};
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain", ".xml": "application/xml" };
const root = __dirname;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (api[url.pathname]) return api[url.pathname](req, res);
  if (url.pathname.startsWith("/api/")) {
    res.writeHead(404, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: false, error: "Not found." }));
  }
  let file = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
  if (url.pathname === "/") file = path.join(root, "index.html");
  // Never serve secrets, deps or server code.
  const rel = path.relative(root, file);
  if (rel.startsWith("..") || rel.startsWith("node_modules") || rel.startsWith(".env") ||
      rel.startsWith("lib" + path.sep) || rel.startsWith("db" + path.sep) ||
      rel.startsWith("scripts" + path.sep) || rel.startsWith("tests" + path.sep) ||
      rel.startsWith("api" + path.sep) ||
      rel === "server.js" || rel === "package-lock.json" || rel === "package.json" ||
      rel === "docker-compose.yml") {
    res.writeHead(403); return res.end("Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache" });
    res.end(data);
  });
});
const port = Number(process.env.PORT || 8000);
server.listen(port, () => console.log(`DevapatlaOne local: http://localhost:${port} (demo OTP mode unless SMTP env is set)`));
