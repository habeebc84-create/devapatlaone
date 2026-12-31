"use strict";
/* Search adapter (Blinkit-style component 3: Elasticsearch -> OpenSearch).
   Licence notes (verified 31 Dec 2026, see docs/ARCHITECTURE.md):
   - OpenSearch: Apache-2.0. REST via fetch — no client library needed.
     Caveat: no true free managed tier; self-host (docker) or pay.
   - Typesense server: GPL-3.0 (NOT MIT); client libraries Apache-2.0.
     REST via fetch here too. Typesense Cloud is paid.
   - Default free path: PostgreSQL pg_trgm similarity (when DATABASE_URL),
     else local catalogue search with typo tolerance (demo fallback). */
const { PRODUCTS, CATEGORIES } = require("../app.js");
const CAT_NAME = Object.fromEntries(CATEGORIES.map(c => [c.id, c.name]));

function editDistance(a, b) {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1,
      dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}
/* Typo-tolerant local search over the built-in catalogue. */
function localSearch(q, limit = 12) {
  const query = String(q || "").trim().toLowerCase();
  if (!query) return [];
  const terms = query.split(/\s+/);
  const scored = [];
  for (const p of PRODUCTS) {
    const hay = (p.name + " " + CAT_NAME[p.cat] + " " + p.unit).toLowerCase();
    const words = hay.split(/[^a-z0-9]+/).filter(Boolean);
    let score = 0;
    for (const term of terms) {
      if (hay.includes(term)) score += 10;
      else if (words.some(w => w.startsWith(term) || term.startsWith(w))) score += 6;
      else if (term.length >= 4 && words.some(w => editDistance(term, w) <= (term.length > 6 ? 2 : 1))) score += 4;
      else { score = -1; break; }
    }
    if (score > 0) scored.push({ ...publicProduct(p), score });
  }
  return scored.sort((a, b) => b.score - a.score || b.rating - a.rating).slice(0, limit);
}
function publicProduct(p) {
  return { id: p.id, name: p.name, cat: p.cat, category: CAT_NAME[p.cat] || p.cat,
    unit: p.unit, price: p.price, mrp: p.mrp, rating: p.rating,
    stock: p.stock, veg: p.veg, icon: p.icon, img: p.img || "" };
}

async function pgSearch(db, q, limit) {
  const like = "%" + q.replace(/[%_\\]/g, "\\$&") + "%";
  try {
    const r = await db.query(
      `SELECT p.*, c.name AS category, COALESCE(i.stock,0) AS stock,
              similarity(lower(p.name), lower($1)) AS sim
         FROM devapatlaone.d1_products p JOIN devapatlaone.d1_categories c ON c.id = p.category_id
         LEFT JOIN devapatlaone.d1_inventory i ON i.product_id = p.id
        WHERE p.active AND (lower(p.name) LIKE lower($2) ESCAPE '\\'
              OR similarity(lower(p.name), lower($1)) > 0.15
              OR lower(c.name) LIKE lower($2) ESCAPE '\\')
        ORDER BY sim DESC, p.rating DESC LIMIT $3`, [q, like, limit]);
    return r.rows.map(rowToProduct);
  } catch {
    const r = await db.query(
      `SELECT p.*, c.name AS category, COALESCE(i.stock,0) AS stock
         FROM devapatlaone.d1_products p JOIN devapatlaone.d1_categories c ON c.id = p.category_id
         LEFT JOIN devapatlaone.d1_inventory i ON i.product_id = p.id
        WHERE p.active AND (lower(p.name) LIKE lower($1) ESCAPE '\\'
              OR lower(c.name) LIKE lower($1) ESCAPE '\\')
        ORDER BY p.rating DESC LIMIT $2`, [like, limit]);
    return r.rows.map(rowToProduct);
  }
}
function rowToProduct(r) {
  return { id: r.id, name: r.name, cat: r.category_id, category: r.category,
    unit: r.unit, price: r.price, mrp: r.mrp, rating: Number(r.rating),
    stock: r.stock, veg: r.veg, icon: r.icon, img: r.img || "" };
}

async function openSearch(env, q, limit, fetchFn) {
  const base = String(env.OPENSEARCH_URL).replace(/\/$/, "");
  const index = env.OPENSEARCH_INDEX || "devapatlaone-products";
  const res = await fetchFn(`${base}/${index}/_search`, { method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ size: limit, query: { multi_match: {
      query: q, fields: ["name^3", "category", "unit"], fuzziness: "AUTO" } } }) });
  if (!res.ok) throw new Error("opensearch " + res.status);
  const data = await res.json();
  return (data.hits?.hits || []).map(h => ({ ...h._source, score: h._score }));
}
async function typesenseSearch(env, q, limit, fetchFn) {
  const base = String(env.TYPESENSE_URL).replace(/\/$/, "");
  const collection = env.TYPESENSE_COLLECTION || "devapatlaone-products";
  const url = `${base}/collections/${collection}/documents/search?q=${encodeURIComponent(q)}` +
    `&query_by=name,category,unit&per_page=${limit}&num_typos=2`;
  const res = await fetchFn(url, { headers: { "X-TYPESENSE-API-KEY": env.TYPESENSE_API_KEY || "" } });
  if (!res.ok) throw new Error("typesense " + res.status);
  const data = await res.json();
  return (data.hits || []).map(h => h.document);
}

/* Returns {results, source} — source is honest about which engine ran. */
async function search(q, { env = process.env, db = null, limit = 12, fetchFn = globalThis.fetch } = {}) {
  const query = String(q || "").trim().slice(0, 80);
  if (!query) return { results: [], source: "empty-query" };
  if (env.OPENSEARCH_URL) {
    try { return { results: await openSearch(env, query, limit, fetchFn), source: "opensearch" }; }
    catch { /* fall through to next engine */ }
  }
  if (env.TYPESENSE_URL) {
    try { return { results: await typesenseSearch(env, query, limit, fetchFn), source: "typesense" }; }
    catch { /* fall through */ }
  }
  if (db && db.configured(env)) {
    try {
      const results = await pgSearch(db, query, limit);
      if (results.length) return { results, source: "postgres-pg_trgm" };
      /* empty pg result: typo search falls through to local catalogue */
    } catch { /* fall through */ }
  }
  return { results: localSearch(query, limit), source: "local-catalogue" };
}
function searchMode(env = process.env) {
  if (env.OPENSEARCH_URL) return "opensearch";
  if (env.TYPESENSE_URL) return "typesense";
  if (require("./db").configured(env)) return "postgres-pg_trgm";
  return "local-catalogue";
}
module.exports = { search, localSearch, editDistance, searchMode, publicProduct, rowToProduct };
