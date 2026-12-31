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

const apiRouter = require("./lib/router").handler;
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png",
  ".webp": "image/webp", ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };
const root = __dirname;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname.startsWith("/api/")) return apiRouter(req, res);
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
    if (err) {
      return fs.readFile(path.join(root, "404.html"), (e2, page) => {
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
        res.end(e2 ? "Not found" : page);
      });
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache" });
    res.end(data);
  });
});
const port = Number(process.env.PORT || 8000);
server.listen(port, () => console.log(`DevapatlaOne local: http://localhost:${port} (demo OTP mode unless SMTP env is set)`));
