/* Index the catalogue into OpenSearch (Apache-2.0) or Typesense
   (server GPL-3.0) via REST — no client library needed.
   Usage:
     OPENSEARCH_URL=http://localhost:9200 node scripts/index-search.mjs
     TYPESENSE_URL=http://localhost:8108 TYPESENSE_API_KEY=... node scripts/index-search.mjs
   With neither set, search uses Postgres pg_trgm / local fallback and
   this script is not needed. Env vars only — never hard-code keys. */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PRODUCTS, CATEGORIES, PRODUCT_IMG } = require("../app.js");
const CAT_NAME = Object.fromEntries(CATEGORIES.map(c => [c.id, c.name]));
const docs = PRODUCTS.map(p => ({ id: p.id, name: p.name, cat: p.cat,
  category: CAT_NAME[p.cat], unit: p.unit, price: p.price, mrp: p.mrp,
  rating: p.rating, stock: p.stock, veg: p.veg, icon: p.icon,
  img: PRODUCT_IMG[p.id] || "" }));

if (process.env.OPENSEARCH_URL) {
  const base = process.env.OPENSEARCH_URL.replace(/\/$/, "");
  const index = process.env.OPENSEARCH_INDEX || "devapatlaone-products";
  await fetch(`${base}/${index}`, { method: "DELETE" }).catch(() => {});
  const create = await fetch(`${base}/${index}`, { method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ settings: { number_of_shards: 1, number_of_replicas: 0 },
      mappings: { properties: {
        name: { type: "text" }, category: { type: "text" }, unit: { type: "text" },
        price: { type: "integer" }, rating: { type: "float" }, veg: { type: "boolean" } } } }) });
  if (!create.ok) throw new Error("opensearch create index " + create.status);
  const bulk = docs.map(d =>
    JSON.stringify({ index: { _index: index, _id: d.id } }) + "\n" + JSON.stringify(d)).join("\n") + "\n";
  const res = await fetch(`${base}/_bulk?refresh=true`, { method: "POST",
    headers: { "Content-Type": "application/x-ndjson" }, body: bulk });
  if (!res.ok) throw new Error("opensearch bulk " + res.status);
  console.log(`indexed ${docs.length} products into OpenSearch index ${index}`);
} else if (process.env.TYPESENSE_URL) {
  const base = process.env.TYPESENSE_URL.replace(/\/$/, "");
  const collection = process.env.TYPESENSE_COLLECTION || "devapatlaone-products";
  const headers = { "X-TYPESENSE-API-KEY": process.env.TYPESENSE_API_KEY || "",
    "Content-Type": "application/json" };
  await fetch(`${base}/collections/${collection}`, { method: "DELETE", headers }).catch(() => {});
  const create = await fetch(`${base}/collections`, { method: "POST", headers,
    body: JSON.stringify({ name: collection, fields: [
      { name: "name", type: "string" }, { name: "category", type: "string", facet: true },
      { name: "unit", type: "string" }, { name: "price", type: "int32" },
      { name: "rating", type: "float" }, { name: "veg", type: "bool", facet: true },
      { name: ".*", type: "auto" } ] }) });
  if (!create.ok) throw new Error("typesense create collection " + create.status);
  const body = docs.map(d => JSON.stringify(d)).join("\n");
  const res = await fetch(
    `${base}/collections/${collection}/documents/import?action=upsert`,
    { method: "POST", headers, body });
  if (!res.ok) throw new Error("typesense import " + res.status);
  console.log(`indexed ${docs.length} products into Typesense collection ${collection}`);
} else {
  console.log("Neither OPENSEARCH_URL nor TYPESENSE_URL set — nothing to index.");
  console.log("Search will use Postgres pg_trgm (DATABASE_URL) or the local catalogue fallback.");
}
