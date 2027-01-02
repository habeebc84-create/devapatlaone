"use strict";
const assert = require("node:assert");
const fs=require("node:fs"),path=require("node:path");
const { PRODUCTS, CATEGORIES, PRODUCT_IMG, computeBill, clampQty, discountPct, validPhone, validPincode, THEMES, LANGUAGES, I18N, normalizeSettings, nextSuggestIndex, barWidths } = require("../app.js");

let passed = 0;
const t = (name, fn) => { fn(); passed++; console.log("ok -", name); };

t("catalogue has 60+ products across 8 categories", () => {
  assert.ok(PRODUCTS.length >= 60, PRODUCTS.length);
  assert.strictEqual(CATEGORIES.length, 8);
  for (const c of CATEGORIES) assert.ok(PRODUCTS.some(p => p.cat === c.id), c.id);
  assert.strictEqual(new Set(PRODUCTS.map(p => p.id)).size, PRODUCTS.length);
});
t("every product price <= mrp and discount sane", () => {
  for (const p of PRODUCTS) { assert.ok(p.price > 0 && p.mrp >= p.price, p.name);
    const d = discountPct(p); assert.ok(d >= 0 && d < 80, p.name); }
});
t("bill: subtotal, delivery fee under threshold, handling", () => {
  const b = computeBill([{ price: 100, mrp: 140, qty: 1 }], "");
  assert.strictEqual(b.subtotal, 100); assert.strictEqual(b.deliveryFee, 25);
  assert.strictEqual(b.handlingFee, 5); assert.strictEqual(b.grandTotal, 130); assert.strictEqual(b.savings, 40);
});
t("bill: free delivery at/above 199, free handling at/above 499", () => {
  assert.strictEqual(computeBill([{ price: 199, mrp: 199, qty: 1 }], "").deliveryFee, 0);
  assert.strictEqual(computeBill([{ price: 499, mrp: 499, qty: 1 }], "").handlingFee, 0);
});
t("coupon FIRST50 needs 299 and discounts 50", () => {
  assert.strictEqual(computeBill([{ price: 200, mrp: 200, qty: 1 }], "FIRST50").couponOk, false);
  const b = computeBill([{ price: 300, mrp: 300, qty: 1 }], "first50");
  assert.strictEqual(b.couponOk, true); assert.strictEqual(b.couponDiscount, 50); assert.strictEqual(b.grandTotal, 255);
});
t("coupon FREEDEL removes delivery fee only above 99", () => {
  assert.strictEqual(computeBill([{ price: 120, mrp: 120, qty: 1 }], "FREEDEL").deliveryFee, 0);
  assert.strictEqual(computeBill([{ price: 50, mrp: 50, qty: 1 }], "FREEDEL").couponOk, false);
});
t("coupon FRESH20 is capped at 80", () => {
  assert.strictEqual(computeBill([{ price: 1000, mrp: 1000, qty: 1 }], "FRESH20").couponDiscount, 80);
  assert.strictEqual(computeBill([{ price: 250, mrp: 250, qty: 1 }], "FRESH20").couponDiscount, 50);
});
t("invalid coupon and empty cart never go negative", () => {
  const b = computeBill([{ price: 10, mrp: 10, qty: 1 }], "HACK999");
  assert.strictEqual(b.couponOk, false); assert.ok(b.grandTotal >= 0);
  assert.strictEqual(computeBill([], "FIRST50").grandTotal, 0);
});
t("quantity guards: negative, fractional, over max, over stock", () => {
  assert.strictEqual(clampQty(-3, 10), 0); assert.strictEqual(clampQty(2.9, 10), 2);
  assert.strictEqual(clampQty(99, 50), 10); assert.strictEqual(clampQty(99, 4), 4);
  assert.strictEqual(clampQty("abc", 10), 0);
  const b = computeBill([{ price: 50, mrp: 50, qty: -5 }], "");
  assert.strictEqual(b.subtotal, 0);
});
t("phone and pincode validation", () => {
  assert.ok(validPhone("9876543210")); assert.ok(validPhone("+91 98765 43210"));
  assert.ok(!validPhone("1234567890")); assert.ok(!validPhone("98765"));
  assert.ok(validPincode("516101")); assert.ok(!validPincode("51610")); assert.ok(!validPincode("abcdef"));
});
t("real photos: 68/72 products + all categories, local file or CDN fallback", () => {
  assert.strictEqual(Object.keys(PRODUCT_IMG).length, 68);
  // Local photos are preferred, but the binaries may not be in a fresh clone
  // yet (see photo-fallback.js; run `npm run fetch-photos` to download them).
  // The runtime contract is: every photo is either on disk OR covered by a
  // Pexels CDN fallback entry, which the fallback test below verifies fully.
  const { PHOTO_FALLBACK } = require("../photo-fallback.js");
  const covered = f => fs.existsSync(path.join(__dirname,"..",f)) || Boolean(PHOTO_FALLBACK[f]);
  for (const f of Object.values(PRODUCT_IMG)) assert.ok(covered(f), f);
  for (const c of CATEGORIES) assert.ok(covered(c.img), c.img);
});

t("theme: one Market theme only", () => {
  assert.deepStrictEqual(THEMES.map(x => x.id), ["market"]);
  assert.strictEqual(THEMES[0].name, "Market");
  for (const th of THEMES) { assert.strictEqual(th.colors.length, 3); assert.ok(th.meta.startsWith("#")); }
});
t("settings normalize: single market theme, invalid values rejected", () => {
  const d = normalizeSettings({});
  assert.strictEqual(d.theme, "market"); assert.strictEqual(d.language, "en");
  assert.strictEqual(d.density, "comfortable"); assert.strictEqual(d.notifOrder, true);
  assert.strictEqual(normalizeSettings({}, { prefersDark: true }).theme, "market");
  assert.strictEqual(normalizeSettings({}, { prefersReducedMotion: true }).reduceMotion, true);
  const bad = normalizeSettings({ theme: "neon", language: "xx", density: "huge", deliveryInstructions: "x".repeat(500) });
  assert.strictEqual(bad.theme, "market"); assert.strictEqual(bad.language, "en");
  assert.strictEqual(bad.density, "comfortable"); assert.strictEqual(bad.deliveryInstructions.length, 200);
  const kept = normalizeSettings({ theme: "ocean", language: "te", density: "compact", vegOnlyDefault: true, notifOffers: true });
  assert.strictEqual(kept.theme, "market"); // old saved theme ignored assert.strictEqual(kept.language, "te");
  assert.strictEqual(kept.density, "compact"); assert.strictEqual(kept.vegOnlyDefault, true);
  assert.strictEqual(normalizeSettings(null).theme, "market");
  assert.strictEqual(normalizeSettings({ theme: "village" }).theme, "market");
  assert.strictEqual(normalizeSettings("junk").language, "en");
});
t("i18n: en/te/hi have identical keys, all non-empty", () => {
  assert.deepStrictEqual(LANGUAGES, ["en", "te", "hi"]);
  const en = Object.keys(I18N.en).sort();
  for (const lang of LANGUAGES) {
    assert.deepStrictEqual(Object.keys(I18N[lang]).sort(), en, lang);
    for (const k of en) assert.ok(String(I18N[lang][k]).trim().length > 0, lang + ":" + k);
  }
  assert.ok(I18N.te.settings !== I18N.en.settings);
  assert.ok(I18N.hi.settings !== I18N.en.settings);
});
t("v4 logo + brand files exist", () => {
  for (const f of ["assets/logo.svg", "assets/logo-light.svg", "assets/logo-dark.svg", "assets/logo-mark.svg", "favicon.svg", "assets/og-image.png", "assets/apple-touch-icon.png", "docs/DevapatlaOne-Website-Guide.pdf"])
    assert.ok(fs.existsSync(path.join(__dirname, "..", f)), f);
});

t("photo fallback: every local photo has a Pexels CDN fallback entry", () => {
  const { PHOTO_FALLBACK } = require("../photo-fallback.js");
  const local = [...Object.values(PRODUCT_IMG), ...CATEGORIES.map(c => c.img),
    "assets/categories/hero-veg.jpg","assets/categories/hero-fruit.jpg","assets/categories/hero-grocery.jpg"];
  for (const p of local) {
    assert.ok(PHOTO_FALLBACK[p], p);
    assert.match(PHOTO_FALLBACK[p], /^https:\/\/images\.pexels\.com\/photos\/\d+\//);
  }
  assert.strictEqual(Object.keys(PHOTO_FALLBACK).length, 79);
});

t("v0.7.23 patterns: suggestion cursor wraps, chart bars scale", () => {
  assert.strictEqual(nextSuggestIndex(-1, 1, 6), 0);
  assert.strictEqual(nextSuggestIndex(-1, -1, 6), 5);
  assert.strictEqual(nextSuggestIndex(5, 1, 6), 0);
  assert.strictEqual(nextSuggestIndex(0, -1, 6), 5);
  assert.strictEqual(nextSuggestIndex(0, 1, 0), -1);
  assert.deepStrictEqual(barWidths([10, 5, 0]), [100, 50, 0]);
  assert.deepStrictEqual(barWidths([0, 0]), [0, 0]);
});

console.log(`\n${passed} tests passed`);
