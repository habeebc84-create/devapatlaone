"use strict";
const assert = require("node:assert");
const { createAuthService, memoryStore, hashOtp, signSession, verifySession, validEmail } =
  require("../lib/auth");

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log("ok -", name); };
const SECRET = "test-secret-for-unit-tests-only";
async function seedCustomers(store, emails) {
  for (const email of emails)
    await store.upsertCustomer({ email, name: "", status: "active",
      invitedBy: "ch4225519@gmail.com", invitedAt: 1, lastInviteSentAt: null, updatedAt: 1 });
}
function demoService(extra = {}) {
  let clock = 1_700_000_000_000;
  const store = extra.store || memoryStore();
  seedCustomers(store, ["a@b.co", "user@example.com"]);
  const svc = createAuthService({ env: {}, secret: SECRET, store,
    mailer: null, demoOtp: true, isProd: false, now: () => clock,
    genOtp: () => "123456", ...extra });
  return { svc, tick: ms => { clock += ms; } };
}

(async () => {
  await t("email validation + normalisation", async () => {
    assert.ok(validEmail("a@b.co")); assert.ok(!validEmail("nope")); assert.ok(!validEmail("a@b"));
    const { svc } = demoService();
    assert.strictEqual((await svc.requestOtp("BAD", "1.1.1.1")).status, 400);
    const r = await svc.requestOtp("  User@Example.COM ", "1.1.1.1");
    assert.strictEqual(r.status, 200); assert.strictEqual(r.json.demoOtp, "123456");
  });
  await t("OTP stored only as hash, never plaintext", async () => {
    const store = memoryStore();
    const { svc } = demoService({ store });
    await svc.requestOtp("a@b.co", "1.1.1.1");
    const c = await store.getChallenge("a@b.co");
    assert.ok(c && c.otpHash !== "123456" && !JSON.stringify(c).includes("123456"));
    assert.strictEqual(c.otpHash, hashOtp(SECRET, "a@b.co", "123456"));
  });
  await t("wrong OTP counts attempts, 5th locks and invalidates", async () => {
    const { svc } = demoService();
    await svc.requestOtp("a@b.co", "1.1.1.1");
    for (let i = 0; i < 4; i++) {
      const r = await svc.verifyOtp("a@b.co", "000000");
      assert.strictEqual(r.status, 400); assert.strictEqual(r.json.attemptsLeft, 4 - i);
    }
    assert.strictEqual((await svc.verifyOtp("a@b.co", "000000")).status, 429);
    assert.strictEqual((await svc.verifyOtp("a@b.co", "123456")).status, 400); // gone
  });
  await t("correct OTP logs in once (single-use), session cookie set", async () => {
    const { svc } = demoService();
    await svc.requestOtp("a@b.co", "1.1.1.1");
    const r = await svc.verifyOtp("a@b.co", "123456");
    assert.strictEqual(r.status, 200); assert.strictEqual(r.json.user.email, "a@b.co");
    assert.match(r.headers["Set-Cookie"], /d1_session=.+HttpOnly.+SameSite=Lax/);
    assert.strictEqual((await svc.verifyOtp("a@b.co", "123456")).status, 400); // reuse fails
    const cookie = r.headers["Set-Cookie"].split(";")[0];
    const me = await svc.me({ headers: { cookie } });
    assert.strictEqual(me.json.user.email, "a@b.co");
    assert.match(svc.logout().headers["Set-Cookie"], /Max-Age=0/);
  });
  await t("expired OTP is rejected and deleted", async () => {
    const { svc, tick } = demoService();
    await svc.requestOtp("a@b.co", "1.1.1.1");
    tick(5 * 60 * 1000 + 1000);
    const r = await svc.verifyOtp("a@b.co", "123456");
    assert.strictEqual(r.status, 400); assert.strictEqual(r.json.expired, true);
  });
  await t("resend cooldown 30s, then allowed", async () => {
    const { svc, tick } = demoService();
    await svc.requestOtp("a@b.co", "1.1.1.1");
    const r = await svc.requestOtp("a@b.co", "1.1.1.1");
    assert.strictEqual(r.status, 429); assert.ok(r.json.retryAfter > 0);
    tick(31 * 1000);
    assert.strictEqual((await svc.requestOtp("a@b.co", "1.1.1.1")).status, 200);
  });
  await t("rate limit per email in window", async () => {
    const { svc, tick } = demoService();
    for (let i = 0; i < 4; i++) { await svc.requestOtp("a@b.co", "1.1.1.1"); tick(31 * 1000); }
    assert.strictEqual((await svc.requestOtp("a@b.co", "1.1.1.1")).status, 429);
  });
  await t("session signing: tamper + expiry rejected", async () => {
    const tok = signSession(SECRET, "a@b.co", 1000);
    assert.strictEqual(verifySession(SECRET, tok, 2000).email, "a@b.co");
    assert.strictEqual(verifySession(SECRET, tok + "x", 2000), null);
    assert.strictEqual(verifySession("other-secret", tok, 2000), null);
    assert.strictEqual(verifySession(SECRET, tok, 1000 + 8 * 24 * 3600 * 1000), null);
  });
  await t("production without SMTP/secret fails closed, no demo leak", async () => {
    const svc = createAuthService({ env: {}, store: memoryStore(), mailer: null, isProd: true });
    const r = await svc.requestOtp("a@b.co", "1.1.1.1");
    assert.strictEqual(r.status, 503); assert.ok(!("demoOtp" in r.json));
  });
  await t("real mailer path: sends, no demoOtp in response", async () => {
    const sent = [];
    const { svc } = demoService({ mailer: async (email, otp) => sent.push([email, otp]), demoOtp: false });
    const r = await svc.requestOtp("a@b.co", "1.1.1.1");
    assert.strictEqual(r.status, 200); assert.deepStrictEqual(sent, [["a@b.co", "123456"]]);
    assert.ok(!("demoOtp" in r.json) && r.json.demo === false);
  });
  await t("mailer failure clears challenge, generic error", async () => {
    const { svc } = demoService({ mailer: async () => { throw new Error("smtp down"); }, demoOtp: false });
    assert.strictEqual((await svc.requestOtp("a@b.co", "1.1.1.1")).status, 502);
    assert.strictEqual((await svc.verifyOtp("a@b.co", "123456")).status, 400);
  });

  /* ----- v5 Google admin/rider ----- */
  const reqWith = r => ({ headers: { cookie: r.headers["Set-Cookie"].split(";")[0] } });
  function googleService(extra = {}) {
    let clock = 1_700_000_000_000;
    const store = extra.store || memoryStore();
    seedCustomers(store, ["cust@example.com"]);
    const svc = createAuthService({ env: {}, secret: SECRET, store,
      mailer: null, demoOtp: true, isProd: false, now: () => clock,
      googleClientId: "test-client-id",
      googleVerifier: async cred => {
        const map = {
          "admin-token": { email: "Ch4225519@Gmail.com", email_verified: true,
            iss: "https://accounts.google.com", aud: "test-client-id",
            exp: clock / 1000 + 3600, name: "Habeeb", picture: "https://example.com/p.png" },
          "rider-token": { email: "rider@example.com", email_verified: true,
            iss: "accounts.google.com", aud: "test-client-id", exp: clock / 1000 + 3600, name: "Rider One" },
          "customer-token": { email: "cust@example.com", email_verified: true,
            iss: "https://accounts.google.com", aud: "test-client-id", exp: clock / 1000 + 3600 },
          "unverified-token": { email: "rider@example.com", email_verified: false,
            iss: "https://accounts.google.com", aud: "test-client-id", exp: clock / 1000 + 3600 },
          "expired-token": { email: "rider@example.com", email_verified: true,
            iss: "https://accounts.google.com", aud: "test-client-id", exp: clock / 1000 - 10 },
          "wrong-aud-token": { email: "ch4225519@gmail.com", email_verified: true,
            iss: "https://accounts.google.com", aud: "someone-else", exp: clock / 1000 + 3600 },
        };
        if (!map[cred]) throw new Error("bad token");
        return map[cred];
      }, ...extra });
    return { svc, tick: ms => { clock += ms; } };
  }
  await t("google: only the one admin email gets admin role", async () => {
    const { svc } = googleService();
    const admin = await svc.googleLogin("admin-token", "1.1.1.1");
    assert.strictEqual(admin.status, 200);
    assert.strictEqual(admin.json.user.role, "admin");
    assert.strictEqual(admin.json.user.email, "ch4225519@gmail.com");
    const cust = await svc.googleLogin("customer-token", "1.1.1.1");
    assert.strictEqual(cust.json.user.role, "customer"); // admin-added customer
    const riderNoGrant = await svc.googleLogin("rider-token", "1.1.1.1");
    assert.strictEqual(riderNoGrant.status, 403); // not added by admin
    assert.strictEqual(riderNoGrant.json.error,
      "Account not added yet. Ask admin to add your email.");
  });
  await t("google: tampered/unverified/expired/wrong-audience tokens rejected", async () => {
    const { svc } = googleService();
    for (const cred of ["nope", "unverified-token", "expired-token", "wrong-aud-token", ""])
      assert.strictEqual((await svc.googleLogin(cred, "1.1.1.1")).status, cred ? 401 : 400, cred);
  });
  await t("google: not configured fails closed (503)", async () => {
    const svc = createAuthService({ env: {}, secret: SECRET, store: memoryStore(),
      mailer: null, isProd: true, googleClientId: "" });
    assert.strictEqual((await svc.googleLogin("admin-token", "1.1.1.1")).status, 503);
    assert.strictEqual(svc.config().json.googleEnabled, false);
    assert.strictEqual(svc.config().json.demoAdminEmail, null); // never broadcast in prod
  });
  await t("admin grants rider -> rider role -> deactivate/remove loses access immediately", async () => {
    const { svc } = googleService();
    const admin = await svc.googleLogin("admin-token", "1.1.1.1");
    const grant = await svc.adminGrantRider(reqWith(admin),
      { email: "Rider@Example.com", name: "Rider One", phone: "98765 43210", vehicle: "Bike" });
    assert.strictEqual(grant.status, 200);
    assert.strictEqual(grant.json.rider.email, "rider@example.com");
    assert.strictEqual(grant.json.rider.grantedBy, "ch4225519@gmail.com");
    assert.ok(grant.json.rider.grantedAt > 0);
    const rider = await svc.googleLogin("rider-token", "1.1.1.1");
    assert.strictEqual(rider.json.user.role, "rider");
    assert.strictEqual((await svc.me(reqWith(rider))).json.user.rider.vehicle, "Bike");
    // deactivate: existing session loses access immediately (fresh check)
    assert.strictEqual((await svc.adminUpdateRider(reqWith(admin),
      { email: "rider@example.com", active: false })).status, 200);
    assert.strictEqual((await svc.me(reqWith(rider))).json.user, null);
    assert.strictEqual((await svc.googleLogin("rider-token", "1.1.1.1")).status, 403);
    // reactivate then remove
    await svc.adminUpdateRider(reqWith(admin), { email: "rider@example.com", active: true });
    assert.strictEqual((await svc.me(reqWith(rider))).json.user.role, "rider");
    assert.strictEqual((await svc.adminRemoveRider(reqWith(admin),
      { email: "rider@example.com" })).status, 200);
    assert.strictEqual((await svc.me(reqWith(rider))).json.user, null);
    assert.strictEqual((await svc.adminRemoveRider(reqWith(admin),
      { email: "rider@example.com" })).status, 404);
  });
  await t("admin rider API: 401 guest, 403 customer and rider", async () => {
    const { svc } = googleService();
    assert.strictEqual((await svc.adminListRiders({ headers: {} })).status, 401);
    const cust = await svc.googleLogin("customer-token", "1.1.1.1");
    assert.strictEqual((await svc.adminListRiders(reqWith(cust))).status, 403);
    assert.strictEqual((await svc.adminGrantRider(reqWith(cust),
      { email: "x@example.com" })).status, 403);
    const admin = await svc.googleLogin("admin-token", "1.1.1.1");
    await svc.adminGrantRider(reqWith(admin), { email: "rider@example.com" });
    const rider = await svc.googleLogin("rider-token", "1.1.1.1");
    assert.strictEqual(rider.json.user.role, "rider");
    assert.strictEqual((await svc.adminListRiders(reqWith(rider))).status, 403);
    assert.strictEqual((await svc.adminRemoveRider(reqWith(rider),
      { email: "rider@example.com" })).status, 403);
  });
  await t("admin cannot grant rider access to the admin email; bad input rejected", async () => {
    const { svc } = googleService();
    const admin = await svc.googleLogin("admin-token", "1.1.1.1");
    assert.strictEqual((await svc.adminGrantRider(reqWith(admin),
      { email: "ch4225519@gmail.com" })).status, 400);
    assert.strictEqual((await svc.adminGrantRider(reqWith(admin),
      { email: "not-an-email" })).status, 400);
    assert.strictEqual((await svc.adminGrantRider(reqWith(admin),
      { email: "r@example.com", phone: "123" })).status, 400);
  });
  await t("OTP login never grants admin/rider, even for the admin email", async () => {
    const { svc } = demoService();
    await svc.requestOtp("ch4225519@gmail.com", "1.1.1.1");
    const r = await svc.verifyOtp("ch4225519@gmail.com", "123456");
    assert.strictEqual(r.json.user.role, "customer");
    assert.strictEqual((await svc.adminListRiders(reqWith(r))).status, 403);
  });
  await t("demo google: same role rules locally, hard-blocked in production", async () => {
    const { svc } = demoService(); // local demo, no Google client id
    assert.strictEqual(svc.config().json.demoGoogle, true);
    assert.strictEqual(svc.config().json.demoAdminEmail, "ch4225519@gmail.com");
    const admin = await svc.demoGoogleLogin("ch4225519@gmail.com", "Habeeb");
    assert.strictEqual(admin.json.user.role, "admin");
    await svc.adminGrantRider(reqWith(admin), { email: "demo.rider@example.com", name: "Demo Rider" });
    const rider = await svc.demoGoogleLogin("demo.rider@example.com");
    assert.strictEqual(rider.json.user.role, "rider");
    const custDenied = await svc.demoGoogleLogin("demo.customer@example.com");
    assert.strictEqual(custDenied.status, 403); // not added yet
    assert.strictEqual(custDenied.json.error,
      "Account not added yet. Ask admin to add your email.");
    await svc.adminInviteCustomer(reqWith(admin), { email: "demo.customer@example.com" });
    const cust = await svc.demoGoogleLogin("demo.customer@example.com");
    assert.strictEqual(cust.json.user.role, "customer");
    const prod = createAuthService({ env: { DEMO_OTP: "true", DEMO_GOOGLE: "true" },
      secret: SECRET, store: memoryStore(), mailer: null, isProd: true });
    assert.strictEqual(prod.config().json.demoGoogle, false);
    assert.strictEqual((await prod.demoGoogleLogin("ch4225519@gmail.com")).status, 403);
  });
  await t("ADMIN_EMAIL override: exactly one different admin, default loses access", async () => {
    const { svc } = googleService({ adminEmail: "boss@example.com" });
    // default admin email is now just an unadded account -> denied
    assert.strictEqual((await svc.googleLogin("admin-token", "1.1.1.1")).status, 403);
    assert.strictEqual(await svc.resolveRole("boss@example.com", "google"), "admin");
    assert.strictEqual(await svc.resolveRole("boss@example.com", "otp"), "customer");
  });
  console.log(`\n${passed} auth tests passed`);
})().catch(e => { console.error(e); process.exit(1); });
