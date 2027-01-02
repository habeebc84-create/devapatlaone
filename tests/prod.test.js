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
    const seedStore = auth.memoryStore();
    await seedStore.upsertCustomer({ email: "user@example.com", name: "", status: "active",
      invitedBy: "ch4225519@gmail.com", invitedAt: 1, lastInviteSentAt: null, updatedAt: 1 });
    const svc = auth.createAuthService({
      env: { NODE_ENV: "production", AUTH_SECRET: "s".repeat(32), RESEND_API_KEY: "k" },
      isProd: true, store: seedStore, genOtp: () => "424242",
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
    assert.strictEqual(r.json.version, "0.7.23");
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

  await t("admin-added accounts only + admin customer CRUD authz (mock sender)", async () => {
    const sent = [];
    const svc = auth.createAuthService({
      env: { NODE_ENV: "production", AUTH_SECRET: "s".repeat(32),
        DATABASE_URL: "postgres://u:p@host/db", RESEND_API_KEY: "k" },
      isProd: true, store: auth.memoryStore(), genOtp: () => "135790",
      mailer: async () => {}, mailSender: async mail => { sent.push(mail); },
      googleVerifier: async cred => ({ email: cred, email_verified: true,
        iss: "https://accounts.google.com", aud: "cid", exp: Date.now() / 1000 + 600 }),
      googleClientId: "cid",
    });
    assert.strictEqual(svc.inviteOnly, true);
    assert.strictEqual(svc.config().json.customerLogin, "admin-added");
    assert.strictEqual(svc.config().json.accountAccess, "admin-only");
    const req = email => ({ headers: { cookie: "d1_session=" +
      auth.signSession("s".repeat(32), email, Date.now(),
        { role: "customer", provider: "google" }) } });
    // guest + customer + rider cannot manage invites
    assert.strictEqual((await svc.adminListCustomers({ headers: {} })).status, 401);
    assert.ok([401, 403].includes((await svc.adminInviteCustomer(req("c@example.com"),
      { email: "x@example.com" })).status));
    // NOT added by admin: OTP + Google both denied with the clear message
    const deniedOtp = await svc.requestOtp("stranger@example.com", "9.9.9.9");
    assert.strictEqual(deniedOtp.status, 403);
    assert.strictEqual(deniedOtp.json.error,
      "Account not added yet. Ask admin to add your email.");
    assert.strictEqual((await svc.verifyOtp("stranger@example.com", "135790")).status, 403);
    const strangerGoogle = await svc.googleLogin("stranger2@example.com", "9.9.9.9");
    assert.strictEqual(strangerGoogle.status, 403);
    assert.strictEqual(strangerGoogle.json.error,
      "Account not added yet. Ask admin to add your email.");
    // admin invites -> mail sent with login link
    const adminReq = req("ch4225519@gmail.com");
    const inv = await svc.adminInviteCustomer(adminReq,
      { email: "Customer@Example.com", name: "Cust" });
    assert.strictEqual(inv.status, 200);
    assert.strictEqual(inv.json.mailSent, true);
    assert.strictEqual(inv.json.customer.status, "invited");
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].to, "customer@example.com");
    assert.ok(sent[0].text.includes("https://devapatlaone.vercel.app"));
    assert.ok(sent[0].subject.includes("account is ready"));
    // invited OTP works and flips invited -> active
    assert.strictEqual((await svc.requestOtp("customer@example.com", "9.9.9.8")).status, 200);
    const login = await svc.verifyOtp("customer@example.com", "135790");
    assert.strictEqual(login.status, 200);
    assert.strictEqual(login.json.user.role, "customer");
    const list = await svc.adminListCustomers(adminReq);
    assert.strictEqual(list.json.customers[0].status, "active");
    // deactivated loses access immediately (me + OTP)
    await svc.adminUpdateCustomer(adminReq, { email: "customer@example.com", status: "deactivated" });
    const cookie = login.headers["Set-Cookie"].split(";")[0];
    assert.strictEqual((await svc.me({ headers: { cookie } })).json.user, null);
    assert.strictEqual((await svc.requestOtp("customer@example.com", "9.9.9.7")).status, 403);
    // resend blocked while deactivated; reactivate + resend works; remove works
    assert.strictEqual((await svc.adminResendInvite(adminReq,
      { email: "customer@example.com" })).status, 400);
    await svc.adminUpdateCustomer(adminReq, { email: "customer@example.com", status: "invited" });
    assert.strictEqual((await svc.adminResendInvite(adminReq,
      { email: "customer@example.com" })).json.mailSent, true);
    assert.strictEqual((await svc.adminRemoveCustomer(adminReq,
      { email: "customer@example.com" })).status, 200);
    // removed from list = account gone, login denied again immediately
    assert.strictEqual((await svc.me({ headers: { cookie } })).json.user, null);
    const removedOtp = await svc.requestOtp("customer@example.com", "9.9.9.6");
    assert.strictEqual(removedOtp.status, 403);
    assert.strictEqual(removedOtp.json.error,
      "Account not added yet. Ask admin to add your email.");
    assert.strictEqual((await svc.googleLogin("customer@example.com", "9.9.9.6")).status, 403);
    // admin email OTP allowed as customer, never admin
    assert.strictEqual((await svc.requestOtp("ch4225519@gmail.com", "9.9.9.5")).status, 200);
    const adminOtp = await svc.verifyOtp("ch4225519@gmail.com", "135790");
    assert.strictEqual(adminOtp.json.user.role, "customer");
  });
  await t("invite without mail provider: saved, honest mailSent=false", async () => {
    const svc = auth.createAuthService({ env: {}, isProd: false,
      store: auth.memoryStore(), mailer: null, mailSender: null });
    const adminReq = { headers: { cookie: "d1_session=" +
      auth.signSession("x", "ch4225519@gmail.com", Date.now(), { provider: "demo-google" }) } };
    // demo service secret is random; use demo-google login for a real session
    const login = await svc.demoGoogleLogin("ch4225519@gmail.com", "Admin");
    const cookie = login.headers["Set-Cookie"].split(";")[0];
    const inv = await svc.adminInviteCustomer({ headers: { cookie } },
      { email: "local@example.com" });
    assert.strictEqual(inv.status, 200);
    assert.strictEqual(inv.json.mailSent, false);
    assert.ok(inv.json.note.includes("NOT sent"));
    assert.strictEqual(svc.inviteOnly, true); // admin-added accounts everywhere
  });
  await t("api function count stays 1", () => {
    const files = fs.readdirSync(path.join(__dirname, "..", "api"));
    assert.deepStrictEqual(files, ["index.js"]);
  });
  await t("custom 404 page + guest UI has no staff links/emails (v0.7.5)", () => {
    const root = path.join(__dirname, "..");
    const nf = fs.readFileSync(path.join(root, "404.html"), "utf8");
    assert.ok(nf.includes("Page not found") && nf.includes("logo-mark.svg"));
    assert.ok(nf.includes('name="q"') && nf.includes("/?cat=fruits-veg#catalog"));
    assert.ok(!/admin|rider|delivery partner|ch4225519/i.test(nf), "404 clean");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    for (const bad of ["footAdminBtn", "footRiderBtn", "Admin (Google)", "Rider (Google)", "ch4225519@gmail.com"])
      assert.ok(!home.includes(bad), "guest home: " + bad);
    const login = home.slice(home.indexOf('id="loginModal"'));
    assert.ok(!/rider|ch4225519/i.test(login), "login modal: no staff links/emails");
    assert.ok(login.includes("added by admin only"), "login modal: admin-added copy");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(!app.includes("footAdminBtn") && !app.includes("footRiderBtn"));
    assert.ok(app.includes('state.view === "admin"'), "private demo gate");
    const server = fs.readFileSync(path.join(root, "server.js"), "utf8");
    assert.ok(server.includes('"404.html"') && server.includes("writeHead(404"));
    const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
    assert.deepStrictEqual(vercel.rewrites,
      [{ source: "/api/:path*", destination: "/api/index.js?path=:path*" }]);
  });
  await t("v0.7.6: COD only + PWA manifest/sw + entry splash", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    assert.ok(home.includes('value="Cash on delivery" checked'), "COD default");
    assert.ok(!home.includes('value="UPI"') && !home.includes('value="Card"'), "no UPI/Card selectable");
    assert.ok(home.includes('rel="manifest"') && home.includes('id="splash"'));
    const man = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8"));
    assert.strictEqual(man.display, "standalone");
    assert.ok(man.icons.length >= 2);
    const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
    assert.ok(sw.includes("/api/") && sw.includes("caches.open"));
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(app.includes("serviceWorker") && app.includes("d1_splash"));
    const backend = fs.readFileSync(path.join(root, "lib/backend.js"), "utf8");
    assert.ok(backend.includes('["Cash on delivery"]'), "server COD only");
  });
  await t("v0.7.7: phone bottom dock", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    for (const nav of ["home", "catalog", "orders", "cart", "account"])
      assert.ok(home.includes(`data-nav="${nav}"`), "dock " + nav);
    assert.ok(home.includes('class="bottom-nav dock"') && home.includes('id="bottomCartCount"'));
    assert.ok(!home.includes('data-nav="wishlist"') && !home.includes('data-nav="settings"'), "dock is 5 items");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    assert.ok(css.includes("@media (max-width:768px)") && css.includes("safe-area-inset-bottom"));
    assert.ok(css.includes('body[data-view="checkout"] .bottom-nav'), "dock hides on checkout");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(app.includes("kb-open") && app.includes("has-cart"));
    // live wording: no demo copy; admin-added account copy present
    for (const bad of ["Demo storefront", "Place demo order", "no real payment", "no invite needed"])
      assert.ok(!home.includes(bad), "customer copy still has: " + bad);
    assert.ok(home.includes("Cash on Delivery") && home.includes("added by admin only"));
    assert.ok(app.includes("flyToCart") && app.includes("countUp") && app.includes("empty-cart-art"), "cart animations");
    assert.ok(css.includes("fly-ghost") && css.includes("popAnim") && css.includes("drawerIn"));
    // single Market theme: no switcher, no other themes
    assert.ok(!home.includes("themeBtn") && !home.includes("themeSwatches"), "no theme switcher");
    assert.ok(!css.includes('data-theme="dark"') && !css.includes('data-theme="village"'), "one theme in css");
    assert.ok(home.includes('dataset.theme="market"'));
  });
  await t("v0.7.9: error-audit fixes", async () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const spans = (home.match(/<span[\s>]/g) || []).length, closes = (home.match(/<\/span>/g) || []).length;
    assert.strictEqual(spans, closes, "balanced span tags");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(app.includes("hashchange") && app.includes("HASH_VIEWS"), "hash routing");
    const manifest = fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8");
    assert.ok(manifest.includes("Admin-added accounts") && manifest.includes("#143c2a"), "manifest admin-added + theme");
    assert.ok(fs.readFileSync(path.join(root, "robots.txt"), "utf8").includes("https://devapatlaone.vercel.app/sitemap.xml"));
    assert.ok(fs.readFileSync(path.join(root, "sitemap.xml"), "utf8").includes("<loc>https://devapatlaone.vercel.app/</loc>"));
    const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
    assert.ok(vercel.redirects.some(r => r.source.includes("/api/")), "api trailing-slash redirect");
    assert.ok(JSON.stringify(vercel.headers).includes("nosniff"), "security headers");
    const backend = require("../lib/backend.js");
    const cat = await backend.catalog({});
    assert.ok(cat.json.products.every(p => !p.img || p.img.startsWith("https://")), "catalog imgs are CDN URLs");
    assert.ok(cat.json.categories.every(c => !c.img || c.img.startsWith("https://")), "category imgs are CDN URLs");
    const s = await backend.searchApi("milk", {});
    assert.ok(s.json.results.every(p => !p.img || p.img.startsWith("https://")), "search imgs are CDN URLs");
  });
  await t("v0.7.10: animated splash + haptic", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    assert.ok(home.includes("splash-logo") && home.includes("sl-tick") && home.includes("sw-l"), "animated logo + letters");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    for (const k of ["logoBounce","tickDraw","leafSway","letterIn","barFill","splash-blob"])
      assert.ok(css.includes(k), "splash css " + k);
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(app.includes("navigator.vibrate") && app.includes("haptic([12, 40, 18])"), "haptic on ADD");
    assert.ok(app.includes("d1_splash"), "once per session");
  });
  await t("v0.7.12: legal pages, no website guide in app", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    for (const v of ["terms","privacy","refunds","delivery","contact"]) {
      assert.ok(home.includes('id="view-' + v + '"'), "legal view " + v);
      assert.ok(home.includes('href="#' + v + '"'), "legal link " + v);
      assert.ok(app.includes('"' + v + '"'), "hash view " + v);
    }
    assert.ok(home.includes("Terms &amp; Conditions") && home.includes("Privacy Policy"));
    assert.ok(home.includes("Cash on Delivery (COD) only"));
    assert.ok(!/Website guide|Guide PDF/.test(home), "no guide links in app");
    assert.ok(!/Website Guide/.test(app), "no guide mention in app.js");
  });
  await t("v0.7.12: festive home, voice search, dark dock", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    assert.ok(home.includes("NEW YEAR") && home.includes('id="festGrid"') && home.includes("PARTY SPECIALS"));
    assert.ok(home.includes('id="micBtn"') && app.includes("SpeechRecognition"), "voice search");
    assert.ok(home.includes("DevapatlaOne in") && home.includes("Order Again"));
    assert.ok(app.includes("renderFest") && app.includes("HOME - "));
    assert.ok(css.includes(".fest-grid") && css.includes("#1d1d22"), "festive + dark dock css");
    assert.ok(!/blinkit/i.test(home) && !/blinkit/i.test(app), "no copied branding");
  });
  await t("v0.7.13: all home sections + categories", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    for (const title of ["Order Again","Best Sellers","Top Deals","New Launch","Fresh Picks","Snacks Corner","Drinks &amp; Juices","Dairy &amp; Breakfast","Staples &amp; Kitchen","Home &amp; Beauty","Party Specials","Shop by category"])
      assert.ok(home.includes(title), "section " + title);
    for (const rail of ["recentRail","bestRail","dealRail","newRail","freshRail","snackRail","drinkRail","dairyRail","stapleRail","homeBeautyRail","partyRail","catGrid","catStrip","festGrid"])
      assert.ok(home.includes('id="' + rail + '"'), "rail " + rail);
    for (const rail of ["#newRail","#drinkRail","#dairyRail","#stapleRail","#homeBeautyRail","#partyRail"])
      assert.ok(app.includes('railInto("' + rail + '"'), "render " + rail);
    assert.ok((home.match(/data-goto-cat=/g) || []).length >= 10, "see-all filters");
  });
  await t("v0.7.14: scrolling fix (tabs pin, section titles sticky, no trap)", () => {
    const root = path.join(__dirname, "..");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(css.includes("top:calc(-1 * var(--header-hide))"), "header top scrolls away, tabs pin");
    assert.ok(css.includes("#view-home .sec-head") && css.includes("top:var(--cat-h)"), "section title sticky under tabs");
    assert.ok(css.includes("scroll-padding-top") && css.includes("scroll-margin-top"), "anchor offset");
    assert.ok(css.includes("overscroll-behavior-x:contain") && css.includes("touch-action:pan-x pan-y"), "rails do not trap page scroll");
    assert.ok(css.includes("overflow-x:clip"), "no horizontal page scroll, sticky preserved");
    assert.ok(app.includes("--header-hide") && app.includes("ResizeObserver"), "sticky offsets measured");
    assert.ok(app.includes("el.scrollLeft = x"), "rail position preserved on re-render");
    assert.ok(!app.includes('behavior: settings.reduceMotion ? "auto" : "smooth"'), "no smooth scroll fighting user");
  });
  await t("v0.7.16: bottom dock animation + style", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(home.includes('class="dock-indicator"'), "sliding indicator in dock");
    assert.ok(css.includes(".dock-indicator") && css.includes("--dock-ind-x"), "indicator slides via measured vars");
    assert.ok(css.includes("dockIconBounce") && css.includes("dockRipple") && css.includes("dockBadgePop"), "icon bounce, ripple, badge pop");
    assert.ok(css.includes("body.dock-hidden .bottom-nav.dock"), "dock hides on scroll down");
    assert.ok(css.includes("body.dock-hidden .cart-bar") && css.includes("body.dock-hidden .toast"), "cart bar/toast glide, no overlap");
    assert.ok(css.includes("#f7c948"), "gold active on dark dock");
    assert.ok(css.includes("prefers-reduced-motion:reduce") && css.includes('html[data-reduce-motion="true"] .dock-indicator'), "reduced motion kills dock animation");
    assert.ok(app.includes("moveDockIndicator") && app.includes("dock-hidden") && app.includes("dock-ripple"), "dock JS: indicator, scroll hide/show, ripple");
    assert.ok(app.includes("dy > 10") && app.includes("dy < -10") && app.includes("y < 90"), "scroll hysteresis, visible near top");
    assert.ok(app.includes('haptic(8)'), "haptic tap on dock");
  });
  await t("admin-only accounts + organised neatly (preview)", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const authSrc = fs.readFileSync(path.join(root, "lib/auth.js"), "utf8");
    assert.ok(authSrc.includes("Account not added yet. Ask admin to add your email."));
    assert.ok(authSrc.includes("const inviteOnly = true"));
    for (const s of ["Add a customer account","Add a rider account","Customer accounts","Rider accounts"])
      assert.ok(home.includes(s), "admin tidy label " + s);
    assert.ok(!home.includes("no invite needed") && !app.includes("open for everyone"));
    assert.ok(css.includes("Organised neatly") && css.includes(".status-pill.st-active"));
    assert.ok(css.includes(".admin-tabs{flex-wrap:nowrap"), "admin tabs one neat row");
    // animations preview kept
    assert.ok(css.includes("ScrollTide-inspired") && app.includes("reveal"), "animations kept");
  });
  await t("preview error audit fixes (1 Jan 2027)", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const vercel = fs.readFileSync(path.join(root, "vercel.json"), "utf8");
    assert.ok(vercel.includes("microphone=(self)"), "voice search mic allowed for self");
    assert.ok(home.includes('id="wishBtn" class="head-btn" aria-label="Wishlist"'), "wishlist labelled icon-only");
    assert.ok(home.includes('id="ordersBtn" class="head-btn" aria-label="Orders"'), "orders labelled icon-only");
    assert.ok(css.includes("preview error-audit fixes"), "audit css present");
    assert.ok(fs.readFileSync(path.join(root, "404.html"), "utf8").includes("#143c2a"), "404 premium theme");
  });
  await t("v0.7.21 navigation styles (mega menu, island, split underline, morphing dock, scroll-spy)", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(home.includes('id="megaBtn"') && home.includes('aria-controls="megaMenu"'), "mega button wired");
    assert.ok(home.includes('id="megaMenu"') && home.includes('id="megaGrid"'), "mega menu present");
    assert.ok(home.includes('id="islandNav"') && home.includes('id="islandCatBtn"'), "island nav present");
    assert.ok(home.includes("v0.7.23"), "version bumped in page");
    assert.ok(css.includes("v0.7.21 NAVIGATION STYLES"), "nav css present");
    assert.ok(css.includes(".head-btn::before") && css.includes(".island-nav"), "split underline + island css");
    assert.ok(css.includes("flex-grow:1.75"), "morphing dock active expands");
    assert.ok(css.includes("button.spy"), "scroll-spy highlight css");
    assert.ok(js.includes("v0.7.21 navigation styles"), "nav js present");
    assert.ok(js.includes("island-on") && js.includes("spyCat"), "island + scroll-spy logic");
    assert.ok(css.includes("preview error-audit fixes"), "error-fix preview preserved");
  });
  await t("v0.7.23 fix audit (CSP header, theme-color, twitter card)", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
    const vercel = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
    const headers = vercel.headers.find(h => h.source === "/(.*)").headers;
    const csp = (headers.find(h => h.key === "Content-Security-Policy") || {}).value || "";
    assert.ok(csp.includes("default-src 'self'"), "CSP default-src self");
    assert.ok(csp.includes("https://accounts.google.com"), "CSP allows Google sign-in");
    assert.ok(csp.includes("https://images.pexels.com"), "CSP allows Pexels photos");
    assert.ok(csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'self'"), "CSP hardening");
    assert.ok(js.includes('meta: "#143c2a"'), "theme-color matches premium green");
    assert.ok(home.includes('content="#143c2a"'), "theme-color meta premium green");
    assert.ok(home.includes('name="twitter:card" content="summary_large_image"'), "twitter large card");
  });
  await t("v0.7.23 layout system + patterns (optimistic cart, Ctrl+K search, admin charts, CI)", () => {
    const root = path.join(__dirname, "..");
    const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
    const css = fs.readFileSync(path.join(root, "styles.css"), "utf8");
    const js = fs.readFileSync(path.join(root, "app.js"), "utf8");
    assert.ok(css.includes("v0.7.23 layout fix: one section/card system"), "layout layer present");
    assert.ok(css.includes("#view-home .sec-head{min-height:76px"), "uniform section heads");
    assert.ok(css.includes("grid-template-rows:auto 2.6em auto auto auto"), "fixed card rows");
    assert.ok(js.includes("Optimistic cart") && js.includes("change reverted"), "optimistic cart revert path");
    assert.ok(js.includes('e.key.toLowerCase() === "k"'), "Ctrl/Cmd+K search");
    assert.ok(js.includes("nextSuggestIndex") && js.includes("aria-activedescendant"), "arrow-key suggestions");
    assert.ok(home.includes('id="adminCharts"') && js.includes("renderAdminCharts"), "admin charts wired");
    assert.ok(js.includes("not live revenue"), "charts labelled honestly");
    const ci = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
    assert.ok(ci.includes("npm test") && ci.includes("pull_request"), "CI runs test suite");
  });
  console.log(`\n${passed} prod tests passed`);
})().catch(e => { console.error(e); process.exit(1); });
