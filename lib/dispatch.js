"use strict";
/* Dispatch / ETA (Blinkit-style component 6: PostgreSQL + PostGIS).
   PostGIS is GPL-2.0-or-later (using it via SQL does not make this app GPL).
   When DATABASE_URL + PostGIS are available, ETA/nearest-zone use
   ST_Contains (zone boundary) and ST_Distance (geography, metres).
   Otherwise an honest haversine fallback runs over the 6 demo areas.
   Coordinates below are APPROXIMATE demo points around Devapatla to be
   replaced with the real store/zone polygons before any real launch.
   H3 (Apache-2.0) hex indexing is a future option for zone analytics —
   not needed at village scale; noted only. */
const { AREAS } = require("../app.js");

const STORE = { name: "DevapatlaOne demo store", lat: 14.0230, lng: 78.6200 };
const AREA_POINTS = [
  { name: "Devapatla Main Road", eta: 12, lat: 14.0235, lng: 78.6210 },
  { name: "Devapatla Bus Stand Area", eta: 14, lat: 14.0250, lng: 78.6180 },
  { name: "School Street, Devapatla", eta: 15, lat: 14.0205, lng: 78.6235 },
  { name: "Temple Street, Devapatla", eta: 16, lat: 14.0215, lng: 78.6165 },
  { name: "Rayachoti Road (near Devapatla)", eta: 22, lat: 14.0450, lng: 78.6400 },
  { name: "Nearby Village Pickup Point", eta: 28, lat: 14.0600, lng: 78.5800 },
];
function haversineM(a, b) {
  const R = 6371000, rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
/* ETA model: 6 mins pick/pack + ride at ~22 km/h average village speed. */
function etaFromDistanceM(m) { return Math.max(8, Math.round(6 + (m / 1000) / 22 * 60)); }

function fallbackEta(areaName) {
  const area = AREA_POINTS.find(a => a.name === areaName) ||
    AREA_POINTS.find(a => a.name.toLowerCase().includes(String(areaName || "").toLowerCase())) ||
    AREA_POINTS[0];
  const distanceM = haversineM(STORE, area);
  return { area: area.name, etaMins: area.eta, distanceM,
    modelEtaMins: etaFromDistanceM(distanceM), source: "fallback-haversine",
    note: "Approximate demo coordinates; PostGIS not configured." };
}
function nearestZoneFallback(lat, lng) {
  const point = { lat: Number(lat), lng: Number(lng) };
  const ranked = AREA_POINTS.map(a => ({ ...a, distanceM: haversineM(point, a) }))
    .sort((x, y) => x.distanceM - y.distanceM);
  const z = ranked[0];
  return { area: z.name, etaMins: z.eta, distanceM: z.distanceM,
    modelEtaMins: etaFromDistanceM(z.distanceM), source: "fallback-haversine" };
}

async function eta(areaName, { env = process.env, db = null, lat, lng } = {}) {
  if (db && db.configured(env) && await db.hasPostgis(env)) {
    try {
      if (lat != null && lng != null) {
        // Zone containing the point wins; else nearest zone centre.
        const r = await db.query(
          `SELECT name, eta_mins,
                  ST_Distance(center, ST_SetSRID(ST_MakePoint($2,$1),4326)::geography) AS distance_m,
                  boundary IS NOT NULL AND
                    ST_Contains(boundary::geometry, ST_SetSRID(ST_MakePoint($2,$1),4326)) AS inside
             FROM devapatlaone.d1_delivery_zones
            WHERE active AND center IS NOT NULL
            ORDER BY inside DESC, distance_m ASC LIMIT 1`,
          [Number(lat), Number(lng)], env);
        if (r.rows[0]) {
          const distanceM = Math.round(Number(r.rows[0].distance_m));
          return { area: r.rows[0].name, etaMins: r.rows[0].eta_mins, distanceM,
            modelEtaMins: etaFromDistanceM(distanceM),
            insideZone: Boolean(r.rows[0].inside), source: "postgis" };
        }
      } else if (areaName) {
        const r = await db.query(
          `SELECT name, eta_mins,
                  ST_Distance(center, ST_SetSRID(ST_MakePoint($3,$2),4326)::geography) AS distance_m
             FROM devapatlaone.d1_delivery_zones
            WHERE active AND center IS NOT NULL AND lower(name) LIKE lower($1)
            ORDER BY distance_m ASC LIMIT 1`,
          ["%" + String(areaName).slice(0, 60) + "%", STORE.lat, STORE.lng], env);
        if (r.rows[0]) {
          const distanceM = Math.round(Number(r.rows[0].distance_m));
          return { area: r.rows[0].name, etaMins: r.rows[0].eta_mins, distanceM,
            modelEtaMins: etaFromDistanceM(distanceM), source: "postgis" };
        }
      }
    } catch { /* fall through to haversine */ }
  }
  return lat != null && lng != null ? nearestZoneFallback(lat, lng) : fallbackEta(areaName);
}
module.exports = { eta, fallbackEta, nearestZoneFallback, haversineM,
  etaFromDistanceM, AREA_POINTS, STORE, AREAS };
