/* Download the local product/category/hero photos into assets/.
   The URLs (and licence credits) live in photo-fallback.js /
   docs/IMAGE-CREDITS.md — this script fetches exactly those Pexels
   CDN files to the local paths the site prefers. Until it is run,
   photo-fallback.js serves the same photos from the CDN, so the
   site still works; running this removes the 404s / hotlinking.
   Usage: node scripts/fetch-photos.mjs [--force]   (npm run fetch-photos) */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { PHOTO_FALLBACK } = require("../photo-fallback.js");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const force = process.argv.includes("--force");

function isImage(buf) {
  if (buf.length < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8) return true; // JPEG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // PNG
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return true;
  return false;
}

const entries = Object.entries(PHOTO_FALLBACK).sort(([a], [b]) => a.localeCompare(b));
let done = 0, skipped = 0;
const failed = [];

for (const [rel, url] of entries) {
  const dest = join(root, rel);
  if (!force && existsSync(dest)) { skipped++; continue; }
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "devapatlaone fetch-photos" },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!isImage(buf)) throw new Error(`not an image (${buf.length} bytes)`);
    mkdirSync(dirname(dest), { recursive: true });
    const tmp = `${dest}.tmp-${process.pid}`;
    writeFileSync(tmp, buf);
    renameSync(tmp, dest);
    done++;
    console.log(`ok      ${rel} (${(buf.length / 1024).toFixed(0)} KB)`);
  } catch (err) {
    failed.push(rel);
    console.log(`FAILED  ${rel}: ${err.message}`);
    try { rmSync(`${dest}.tmp-${process.pid}`, { force: true }); } catch { /* ignore */ }
  }
}

console.log(`\n${done} downloaded, ${skipped} already present, ${failed.length} failed (${entries.length} photos total)`);
if (failed.length) {
  console.error("Re-run with network access to images.pexels.com, or keep relying on the CDN fallback in photo-fallback.js.");
  process.exit(1);
}
