"use strict";
/* DevapatlaOne auth: customer email-OTP + Google sign-in for admin/riders.
   Open source used (published npm packages, nothing vendored):
   - nodemailer (MIT-0, github.com/nodemailer/nodemailer) — sends the OTP mail via SMTP.
   - pg / node-postgres (MIT, github.com/brianc/node-postgres) — optional durable storage.
   - google-auth-library 10.9.1 (Apache-2.0, googleapis/google-auth-library-nodejs)
     — verifies Google ID tokens server-side. v11 needs Node >=22; v10 supports
     Node >=18, matching this site's engines >=20.
   Better Auth (MIT) was evaluated and not used: its email-OTP plugin needs a
   framework + DB adapter setup that is heavier than this static site needs;
   this small service implements the same OTP rules directly.

   Roles (resolved server-side only, never from client claims):
   - admin:    Google sign-in with the ONE admin email (ADMIN_EMAIL env,
               default below). No admin list. OTP login never grants admin.
   - rider:    Google sign-in whose email has an ACTIVE rider-access record
               granted by the admin (see /api/admin/riders).
   - customer: ONLY an email the admin added (Customers tab), via OTP
     or Google. Riders likewise only when admin-granted. No open sign-up:
     an unadded email is denied with a clear message. */
const crypto = require("node:crypto");

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_PER_EMAIL = 4;
const RATE_MAX_PER_IP = 12;
const COOKIE_NAME = "d1_session";
/* The ONE admin Google email (directed by Habeeb for Devapatla One admin).
   Overridable via ADMIN_EMAIL env — still exactly one email, never a list. */
const DEFAULT_ADMIN_EMAIL = "ch4225519@gmail.com";
const ROLES = ["admin", "rider", "customer"];

const normalizeEmail = v => String(v || "").trim().toLowerCase();
const validEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254;
const b64url = buf => Buffer.from(buf).toString("base64url");
function hmac(secret, data) { return crypto.createHmac("sha256", secret).update(data).digest(); }
function hashOtp(secret, email, otp) { return b64url(hmac(secret, `otp:${email}:${otp}`)); }
function safeEqual(a, b) {
  const ba = Buffer.from(String(a)), bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
function signSession(secret, email, now = Date.now(), extra = {}) {
  const payload = b64url(JSON.stringify({ email, exp: now + SESSION_TTL_MS,
    role: ROLES.includes(extra.role) ? extra.role : "customer",
    name: String(extra.name || "").slice(0, 80),
    picture: String(extra.picture || "").slice(0, 500),
    provider: String(extra.provider || "otp").slice(0, 20) }));
  return `${payload}.${b64url(hmac(secret, `session:${payload}`))}`;
}
function verifySession(secret, token, now = Date.now()) {
  if (!token || typeof token !== "string") return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig || !safeEqual(sig, b64url(hmac(secret, `session:${payload}`)))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!validEmail(data.email) || !data.exp || data.exp < now) return null;
    return { email: data.email, exp: data.exp,
      role: ROLES.includes(data.role) ? data.role : "customer",
      name: String(data.name || ""), picture: String(data.picture || ""),
      provider: String(data.provider || "otp") };
  } catch { return null; }
}
function parseCookies(req) {
  const out = {};
  for (const part of String((req.headers && req.headers.cookie) || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function sessionCookie(token, { secure, clear } = {}) {
  const bits = [`${COOKIE_NAME}=${clear ? "" : token}`, "Path=/", "HttpOnly", "SameSite=Lax",
    `Max-Age=${clear ? 0 : Math.floor(SESSION_TTL_MS / 1000)}`];
  if (secure) bits.push("Secure");
  return bits.join("; ");
}

/* ---------------- stores ---------------- */
function memoryStore() {
  const challenges = new Map(), users = new Map(), rate = [], riders = new Map(), customers = new Map();
  return {
    kind: "memory",
    async getChallenge(email) { return challenges.get(email) || null; },
    async setChallenge(email, c) { challenges.set(email, c); },
    async deleteChallenge(email) { challenges.delete(email); },
    async upsertUser(email, now) {
      const u = users.get(email) || { email, createdAt: now };
      u.lastLoginAt = now; users.set(email, u); return u;
    },
    async countRate(email, ip, since) {
      return {
        email: rate.filter(r => r.email === email && r.at >= since).length,
        ip: rate.filter(r => r.ip === ip && r.at >= since).length,
      };
    },
    async addRate(email, ip, at) {
      rate.push({ email, ip, at });
      while (rate.length && rate[0].at < at - RATE_WINDOW_MS) rate.shift();
    },
    /* rider access (demo/in-memory; durable copy lives in Postgres) */
    async listRiders() { return [...riders.values()].sort((a, b) => a.email.localeCompare(b.email)); },
    async getRider(email) { return riders.get(email) || null; },
    async upsertRider(rec) { riders.set(rec.email, { ...rec }); return riders.get(rec.email); },
    async deleteRider(email) { return riders.delete(email); },
    async listCustomers() { return [...customers.values()].sort((a, b) => a.email.localeCompare(b.email)); },
    async getCustomer(email) { return customers.get(email) || null; },
    async upsertCustomer(rec) { customers.set(rec.email, { ...rec }); return customers.get(rec.email); },
    async deleteCustomer(email) { return customers.delete(email); },
  };
}

function pgStore(env) {
  const db = require("./db");
  const q = (text, params) => db.query(text, params, env);
  return {
    kind: "postgres",
    async getChallenge(email) {
      const r = await q("SELECT * FROM devapatlaone.d1_otp_challenges WHERE email=$1", [email]);
      if (!r.rows[0]) return null;
      const c = r.rows[0];
      return { otpHash: c.otp_hash, expiresAt: Number(c.expires_at),
        attempts: c.attempts, lastSentAt: Number(c.last_sent_at) };
    },
    async setChallenge(email, c) {
      await q(`INSERT INTO devapatlaone.d1_otp_challenges (email,otp_hash,expires_at,attempts,last_sent_at)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT (email) DO UPDATE
        SET otp_hash=$2, expires_at=$3, attempts=$4, last_sent_at=$5`,
        [email, c.otpHash, c.expiresAt, c.attempts, c.lastSentAt]);
    },
    async deleteChallenge(email) {
      await q("DELETE FROM devapatlaone.d1_otp_challenges WHERE email=$1", [email]);
    },
    async upsertUser(email) {
      await q(`INSERT INTO devapatlaone.d1_users (email,last_login_at) VALUES ($1,now())
        ON CONFLICT (email) DO UPDATE SET last_login_at=now()`, [email]);
      return { email };
    },
    async countRate(email, ip, since) {
      const r = await q(`SELECT
        count(*) FILTER (WHERE email=$1) AS by_email,
        count(*) FILTER (WHERE ip=$2) AS by_ip
        FROM devapatlaone.d1_otp_rate WHERE at >= $3`, [email, ip, since]);
      return { email: Number(r.rows[0].by_email), ip: Number(r.rows[0].by_ip) };
    },
    async addRate(email, ip, at) {
      await q("INSERT INTO devapatlaone.d1_otp_rate (email,ip,at) VALUES ($1,$2,$3)", [email, ip, at]);
      await q("DELETE FROM devapatlaone.d1_otp_rate WHERE at < $1", [at - RATE_WINDOW_MS]);
    },
    async listRiders() {
      const r = await q("SELECT * FROM devapatlaone.d1_rider_access ORDER BY email");
      return r.rows.map(riderRow);
    },
    async getRider(email) {
      const r = await q("SELECT * FROM devapatlaone.d1_rider_access WHERE email=$1", [email]);
      return r.rows[0] ? riderRow(r.rows[0]) : null;
    },
    async upsertRider(rec) {
      const r = await q(`INSERT INTO devapatlaone.d1_rider_access
        (email,name,phone,vehicle,active,granted_by,granted_at,updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,to_timestamp($7/1000.0),now())
        ON CONFLICT (email) DO UPDATE SET name=$2, phone=$3, vehicle=$4,
          active=$5, granted_by=$6, updated_at=now()
        RETURNING *`,
        [rec.email, rec.name, rec.phone, rec.vehicle, rec.active, rec.grantedBy, rec.grantedAt]);
      return riderRow(r.rows[0]);
    },
    async deleteRider(email) {
      const r = await q("DELETE FROM devapatlaone.d1_rider_access WHERE email=$1", [email]);
      return r.rowCount > 0;
    },
    async listCustomers() {
      const r = await q("SELECT * FROM devapatlaone.d1_customer_access ORDER BY email");
      return r.rows.map(customerRow);
    },
    async getCustomer(email) {
      const r = await q("SELECT * FROM devapatlaone.d1_customer_access WHERE email=$1", [email]);
      return r.rows[0] ? customerRow(r.rows[0]) : null;
    },
    async upsertCustomer(rec) {
      const r = await q(`INSERT INTO devapatlaone.d1_customer_access
        (email,name,status,invited_by,invited_at,last_invite_sent_at,updated_at)
        VALUES ($1,$2,$3,$4,to_timestamp($5/1000.0),
          CASE WHEN $6::bigint IS NULL THEN NULL ELSE to_timestamp($6/1000.0) END,now())
        ON CONFLICT (email) DO UPDATE SET name=$2, status=$3, invited_by=$4,
          last_invite_sent_at=CASE WHEN $6::bigint IS NULL
            THEN devapatlaone.d1_customer_access.last_invite_sent_at
            ELSE to_timestamp($6/1000.0) END, updated_at=now()
        RETURNING *`,
        [rec.email, rec.name, rec.status, rec.invitedBy, rec.invitedAt, rec.lastInviteSentAt || null]);
      return customerRow(r.rows[0]);
    },
    async deleteCustomer(email) {
      const r = await q("DELETE FROM devapatlaone.d1_customer_access WHERE email=$1", [email]);
      return r.rowCount > 0;
    },
  };
}
function customerRow(c) {
  return { email: c.email, name: c.name || "", status: c.status,
    invitedBy: c.invited_by || "",
    invitedAt: c.invited_at ? new Date(c.invited_at).getTime() : null,
    lastInviteSentAt: c.last_invite_sent_at ? new Date(c.last_invite_sent_at).getTime() : null,
    updatedAt: c.updated_at ? new Date(c.updated_at).getTime() : null };
}
function riderRow(c) {
  return { email: c.email, name: c.name || "", phone: c.phone || "", vehicle: c.vehicle || "",
    active: Boolean(c.active), grantedBy: c.granted_by || "",
    grantedAt: c.granted_at ? new Date(c.granted_at).getTime() : null,
    updatedAt: c.updated_at ? new Date(c.updated_at).getTime() : null };
}

/* ---------------- mail ----------------
   Two free routes, no extra dependency for either:
   (a) Resend HTTPS API via fetch when RESEND_API_KEY is set (Resend is a
       hosted service with a free tier; its Node SDK resend/resend-node is
       MIT but deliberately NOT adopted — one fetch call needs no dep).
       MAIL_FROM defaults to onboarding@resend.dev, which only delivers
       to the Resend account owner's email until a domain is verified.
   (b) SMTP via Nodemailer (MIT-0, github.com/nodemailer/nodemailer),
       e.g. Gmail app password or Resend SMTP.
   Resend wins when both are configured. Errors are generic to callers;
   the OTP is never logged. */
function smtpConfigured(env) {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}
function mailProvider(env = process.env) {
  if (String(env.RESEND_API_KEY || "").trim()) return "resend";
  if (smtpConfigured(env)) return "smtp";
  return "none";
}
function otpMail(email, otp, from) {
  return {
    from, to: email,
    subject: `${otp} is your DevapatlaOne login code`,
    text: `Your DevapatlaOne login code is ${otp}. It expires in 5 minutes.\n\nIf you did not request this, ignore this email — nobody can log in without the code.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto">
        <div style="background:#f8cb46;padding:18px 22px;border-radius:14px 14px 0 0">
          <strong style="font-size:22px">devapatla<span style="color:#0c831f">one</span></strong></div>
        <div style="border:1px solid #e5e5e5;border-top:0;padding:22px;border-radius:0 0 14px 14px">
          <p>Your login code is:</p>
          <p style="font-size:34px;font-weight:800;letter-spacing:8px;margin:12px 0">${otp}</p>
          <p>It expires in <strong>5 minutes</strong>. Never share this code with anyone.</p>
          <p style="color:#666;font-size:13px">If you did not request this, ignore this email — nobody can log in without the code.</p>
        </div></div>`,
  };
}
function resendPayload(env, email, otp) {
  const mail = otpMail(email, otp, env.MAIL_FROM || "DevapatlaOne <onboarding@resend.dev>");
  return { from: mail.from, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html };
}
function makeMailer(env, fetchFn = globalThis.fetch) {
  const provider = mailProvider(env);
  if (provider === "resend") {
    return async (email, otp) => {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${String(env.RESEND_API_KEY).trim()}`,
          "Content-Type": "application/json" },
        body: JSON.stringify(resendPayload(env, email, otp)),
      });
      if (!res.ok) throw new Error("mail send failed"); // no provider detail/code leaked
    };
  }
  if (provider === "smtp") {
    const nodemailer = require("nodemailer");
    const transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT || 587),
      secure: String(env.SMTP_SECURE || "").toLowerCase() === "true" || Number(env.SMTP_PORT) === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
    const from = env.MAIL_FROM || `DevapatlaOne <${env.SMTP_USER}>`;
    return async (email, otp) => { await transport.sendMail(otpMail(email, otp, from)); };
  }
  return null;
}

/* Generic sender for invite mail: same providers, no extra dependency. */
function makeMailSender(env, fetchFn = globalThis.fetch) {
  const provider = mailProvider(env);
  if (provider === "none") return null;
  if (provider === "resend") return async mail => {
    const res = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": `Bearer ${String(env.RESEND_API_KEY).trim()}`,
        "Content-Type": "application/json" },
      body: JSON.stringify({ from: mail.from, to: [mail.to], subject: mail.subject,
        text: mail.text, html: mail.html }),
    });
    if (!res.ok) throw new Error("mail send failed");
  };
  const nodemailer = require("nodemailer");
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587),
    secure: String(env.SMTP_SECURE || "").toLowerCase() === "true" || Number(env.SMTP_PORT) === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return async mail => { await transport.sendMail(mail); };
}
function mailFrom(env) {
  if (env.MAIL_FROM) return env.MAIL_FROM;
  return mailProvider(env) === "smtp"
    ? `DevapatlaOne <${env.SMTP_USER}>` : "DevapatlaOne <onboarding@resend.dev>";
}
function appUrl(env = process.env) {
  const raw = String(env.APP_URL || "https://devapatlaone.vercel.app").trim().replace(/\/+$/, "");
  return /^https?:\/\/[^\s]+$/.test(raw) ? raw : "https://devapatlaone.vercel.app";
}
function inviteMail(env, email, name) {
  const url = appUrl(env);
  const hi = name ? `Hi ${name},` : "Hi,";
  return {
    from: mailFrom(env), to: email,
    subject: "Your DevapatlaOne account is ready",
    text: `${hi}\n\nThe admin has added your account on DevapatlaOne.\n\nOpen ${url} and log in with this email address (${email}) — we'll email you a 6-digit login code.\n\nIf you didn't expect this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto">
        <div style="background:#0b3d1e;padding:18px 22px;border-radius:14px 14px 0 0">
          <strong style="font-size:22px;color:#c8f169">devapatlaone</strong></div>
        <div style="border:1px solid #e5e5e5;border-top:0;padding:22px;border-radius:0 0 14px 14px">
          <p>${hi}</p>
          <p>The admin has added your account on <strong>DevapatlaOne</strong>.</p>
          <p><a href="${url}" style="display:inline-block;background:#146c2e;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Open DevapatlaOne</a></p>
          <p>Log in with this email address (<strong>${email}</strong>) — we'll email you a 6-digit login code.</p>
          <p style="color:#666;font-size:13px">If you didn't expect this, ignore this email.</p>
        </div></div>`,
  };
}

/* ---------------- service ---------------- */
function createAuthService(opts = {}) {
  const env = opts.env || process.env;
  const isProd = opts.isProd ?? (env.NODE_ENV === "production" || Boolean(env.VERCEL));
  const mailer = opts.mailer !== undefined ? opts.mailer : makeMailer(env);
  const mailSender = opts.mailSender !== undefined ? opts.mailSender
    : (opts.inviteMailer ? async mail => opts.inviteMailer(mail) : makeMailSender(env));
  /* ALL accounts are added by admin only: customers must be on the admin
     customer list (invited/active), riders must hold an active grant, and
     admin is the one Google email. No open sign-up. */
  const inviteOnly = true;
  // Demo OTP is shown on screen ONLY in explicit demo mode, or locally with no
  // SMTP configured. In production without SMTP (and no DEMO_OTP=true) login
  // fails closed instead of leaking codes.
  const demoOtp = opts.demoOtp ?? (String(env.DEMO_OTP || "").toLowerCase() === "true" || (!mailer && !isProd));
  const secret = opts.secret || env.AUTH_SECRET || (isProd && !demoOtp ? "" : crypto.randomBytes(32).toString("hex"));
  const store = opts.store || (require("./db").configured(env) ? pgStore(env) : memoryStore());
  const now = opts.now || (() => Date.now());
  const genOtp = opts.genOtp || (() => String(crypto.randomInt(0, 1000000)).padStart(6, "0"));
  const configured = () => Boolean(secret) && Boolean(mailer || demoOtp);
  /* Exactly ONE admin email. ADMIN_EMAIL overrides the default; an invalid
     override means nobody is admin (fail closed), never a list. */
  const adminEmail = opts.adminEmail !== undefined ? normalizeEmail(opts.adminEmail)
    : (env.ADMIN_EMAIL ? normalizeEmail(env.ADMIN_EMAIL) : DEFAULT_ADMIN_EMAIL);
  const googleClientId = opts.googleClientId !== undefined ? String(opts.googleClientId || "")
    : String(env.GOOGLE_CLIENT_ID || "");
  /* Demo Google sign-in: local/demo only, NEVER in production — even if
     DEMO_OTP=true is set there. Real Google needs GOOGLE_CLIENT_ID. */
  const demoGoogle = opts.demoGoogle ?? (!isProd &&
    (String(env.DEMO_GOOGLE || "").toLowerCase() === "true" ||
     String(env.DEMO_OTP || "").toLowerCase() === "true" || !googleClientId));
  const googleAttempts = []; // per-IP rate limit for Google sign-in
  let googleClient = null;
  const verifyGoogleToken = opts.googleVerifier || (async credential => {
    const { OAuth2Client } = require("google-auth-library");
    googleClient ||= new OAuth2Client(googleClientId);
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: googleClientId });
    return ticket.getPayload();
  });

  /* Role is ALWAYS resolved here from the verified email + rider store.
     Admin/rider roles are only issued for Google (or demo-Google) sessions;
     an OTP session is always a customer, even for the admin email. */
  async function resolveRole(email, provider) {
    if (provider !== "google" && provider !== "demo-google") return "customer";
    if (adminEmail && validEmail(adminEmail) && email === adminEmail) return "admin";
    const rider = await store.getRider(email);
    return rider && rider.active ? "rider" : "customer";
  }
  async function customerAccessState(email) {
    if (email === adminEmail) return "admin"; // admin may also shop as customer
    const rec = await store.getCustomer(email);
    return rec ? rec.status : "none"; // invited | active | deactivated | none
  }
  async function hasCustomerAccess(email) {
    const s = await customerAccessState(email);
    return s === "admin" || s === "invited" || s === "active";
  }
  const NOT_ADDED = "Account not added yet. Ask admin to add your email.";
  async function accessDenied(email) {
    const s = await customerAccessState(email);
    return s === "deactivated"
      ? { status: 403, json: { ok: false, deactivated: true,
          error: "This account has been deactivated. Please contact the store." } }
      : { status: 403, json: { ok: false, notAdded: true, error: NOT_ADDED } };
  }
  async function issueUser(email, { name = "", picture = "", provider }) {
    const role = await resolveRole(email, provider);
    if (role === "customer") {
      const rec = await store.getCustomer(email);
      if (rec && rec.status === "invited")
        await store.upsertCustomer({ ...rec, status: "active", updatedAt: now() });
    }
    await store.upsertUser(email, now());
    const user = { email, name, picture, role, provider };
    const token = signSession(secret, email, now(), user);
    return { status: 200, json: { ok: true, user },
      headers: { "Set-Cookie": sessionCookie(token, { secure: isProd }) } };
  }
  function sessionUser(req) {
    if (!secret) return null;
    return verifySession(secret, parseCookies(req)[COOKIE_NAME], now());
  }
  /* Fresh role check: revoking a rider (or changing ADMIN_EMAIL) takes
     effect immediately, without waiting for the 7-day cookie to expire. */
  async function freshUser(req) {
    const s = sessionUser(req);
    if (!s) return null;
    const role = await resolveRole(s.email, s.provider);
    /* Removed/deactivated/unadded customers lose access immediately. */
    if (role === "customer" && !(await hasCustomerAccess(s.email))) return null;
    const user = { email: s.email, name: s.name, picture: s.picture, role, provider: s.provider };
    if (role === "rider") user.rider = await store.getRider(s.email);
    return user;
  }

  async function requestOtp(rawEmail, ip) {
    const email = normalizeEmail(rawEmail);
    if (!validEmail(email)) return { status: 400, json: { ok: false, error: "Enter a valid email address." } };
    if (!configured())
      return { status: 503, json: { ok: false, error: "Login is not configured yet. Please try again later." } };
    const t = now();
    const counts = await store.countRate(email, ip || "unknown", t - RATE_WINDOW_MS);
    if (counts.email >= RATE_MAX_PER_EMAIL || counts.ip >= RATE_MAX_PER_IP)
      return { status: 429, json: { ok: false, error: "Too many code requests. Please try again in a few minutes.", retryAfter: 300 } };
    if (!(await hasCustomerAccess(email))) {
      await store.addRate(email, ip || "unknown", t); // rate-limit probing too
      return accessDenied(email);
    }
    const existing = await store.getChallenge(email);
    if (existing && t - existing.lastSentAt < RESEND_COOLDOWN_MS) {
      const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - (t - existing.lastSentAt)) / 1000);
      return { status: 429, json: { ok: false, error: `Please wait ${retryAfter}s before requesting another code.`, retryAfter } };
    }
    const otp = genOtp();
    await store.setChallenge(email, {
      otpHash: hashOtp(secret, email, otp), expiresAt: t + OTP_TTL_MS, attempts: 0, lastSentAt: t,
    });
    await store.addRate(email, ip || "unknown", t);
    if (mailer) {
      try { await mailer(email, otp); }
      catch {
        await store.deleteChallenge(email);
        return { status: 502, json: { ok: false, error: "We could not send the code. Please try again." } };
      }
    }
    // Generic message either way — never reveals whether an account exists.
    const json = { ok: true, message: "If that email can receive mail, a 6-digit code is on its way.",
      demo: demoOtp && !mailer, expiresIn: OTP_TTL_MS / 1000, resendAfter: RESEND_COOLDOWN_MS / 1000 };
    if (json.demo) json.demoOtp = otp; // demo mode only, gated above
    return { status: 200, json };
  }

  async function verifyOtp(rawEmail, rawOtp) {
    const email = normalizeEmail(rawEmail);
    const otp = String(rawOtp || "").trim();
    if (!validEmail(email) || !/^\d{6}$/.test(otp))
      return { status: 400, json: { ok: false, error: "Enter the 6-digit code." } };
    if (!configured())
      return { status: 503, json: { ok: false, error: "Login is not configured yet. Please try again later." } };
    if (!(await hasCustomerAccess(email))) return accessDenied(email);
    const t = now();
    const c = await store.getChallenge(email);
    if (!c) return { status: 400, json: { ok: false, error: "That code is not valid. Request a new one." } };
    if (c.expiresAt < t) {
      await store.deleteChallenge(email);
      return { status: 400, json: { ok: false, error: "That code has expired. Request a new one.", expired: true } };
    }
    if (!safeEqual(c.otpHash, hashOtp(secret, email, otp))) {
      c.attempts += 1;
      if (c.attempts >= MAX_ATTEMPTS) {
        await store.deleteChallenge(email);
        return { status: 429, json: { ok: false, error: "Too many wrong attempts. Request a new code." } };
      }
      await store.setChallenge(email, c);
      return { status: 400, json: { ok: false,
        error: `Wrong code. ${MAX_ATTEMPTS - c.attempts} attempt(s) left.`, attemptsLeft: MAX_ATTEMPTS - c.attempts } };
    }
    await store.deleteChallenge(email); // single-use
    return issueUser(email, { provider: "otp" }); // OTP = customer role only
  }

  async function googleLogin(credential, ip) {
    if (!secret || !googleClientId)
      return { status: 503, json: { ok: false, error: "Google login is not configured yet. Please try again later." } };
    const t = now();
    while (googleAttempts.length && googleAttempts[0].at < t - RATE_WINDOW_MS) googleAttempts.shift();
    if (googleAttempts.filter(a => a.ip === (ip || "unknown")).length >= 20)
      return { status: 429, json: { ok: false, error: "Too many sign-in attempts. Please try again in a few minutes." } };
    googleAttempts.push({ ip: ip || "unknown", at: t });
    if (!credential || typeof credential !== "string" || credential.length > 4096)
      return { status: 400, json: { ok: false, error: "Google sign-in could not be verified." } };
    let payload;
    try { payload = await verifyGoogleToken(credential); }
    catch { return { status: 401, json: { ok: false, error: "Google sign-in could not be verified." } }; }
    const email = normalizeEmail(payload && payload.email);
    const issOk = ["accounts.google.com", "https://accounts.google.com"].includes(payload && payload.iss);
    const verified = payload && (payload.email_verified === true || payload.email_verified === "true");
    if (!payload || !validEmail(email) || !verified || !issOk ||
        (payload.aud && payload.aud !== googleClientId) ||
        (payload.exp && payload.exp * 1000 < t))
      return { status: 401, json: { ok: false, error: "Google sign-in could not be verified." } };
    if ((await resolveRole(email, "google")) === "customer" &&
        !(await hasCustomerAccess(email))) return accessDenied(email);
    return issueUser(email, { name: String(payload.name || "").slice(0, 80),
      picture: String(payload.picture || "").slice(0, 500), provider: "google" });
  }

  /* Local demo simulation of Google sign-in (no Google account involved).
     Role resolution is identical to real Google; only the identity proof is
     simulated, which is why this is hard-blocked in production. */
  async function demoGoogleLogin(rawEmail, rawName) {
    if (!demoGoogle || isProd)
      return { status: 403, json: { ok: false, error: "Demo sign-in is not available here." } };
    if (!secret)
      return { status: 503, json: { ok: false, error: "Login is not configured yet. Please try again later." } };
    const email = normalizeEmail(rawEmail);
    if (!validEmail(email))
      return { status: 400, json: { ok: false, error: "Enter a valid email address." } };
    if ((await resolveRole(email, "demo-google")) === "customer" &&
        !(await hasCustomerAccess(email))) return accessDenied(email);
    const name = String(rawName || "").trim().slice(0, 80) ||
      email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    return issueUser(email, { name, provider: "demo-google" });
  }

  function config() {
    return { status: 200, json: { ok: true,
      googleEnabled: Boolean(googleClientId),
      googleClientId: googleClientId || null, // public identifier, not a secret
      demoMode: demoGoogle || (demoOtp && !mailer), inviteOnly, customerLogin: "admin-added", accountAccess: "admin-only",
      demoGoogle, demoOtp: demoOtp && !mailer,
      // Admin email is only revealed in local demo mode (to prefill the demo
      // panel); real deployments never broadcast it.
      demoAdminEmail: demoGoogle ? adminEmail : null } };
  }

  /* ----- admin: rider access management (admin session only) ----- */
  async function requireAdmin(req) {
    const user = await freshUser(req);
    if (!user) return { error: { status: 401, json: { ok: false, error: "Login required." } } };
    if (user.role !== "admin")
      return { error: { status: 403, json: { ok: false, error: "Admin access is restricted to the one admin Google account." } } };
    return { user };
  }
  const cleanPhone = v => String(v || "").replace(/[\s-]/g, "").replace(/^\+91/, "");
  async function adminListRiders(req) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    return { status: 200, json: { ok: true, riders: await store.listRiders(), store: store.kind } };
  }
  async function adminGrantRider(req, body = {}) {
    const { user, error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    if (!validEmail(email))
      return { status: 400, json: { ok: false, error: "Enter the rider's valid Google email address." } };
    if (email === adminEmail)
      return { status: 400, json: { ok: false, error: "That is the one admin account — it already has full access." } };
    const phone = cleanPhone(body.phone);
    if (phone && !/^[6-9]\d{9}$/.test(phone))
      return { status: 400, json: { ok: false, error: "Enter a valid 10-digit rider phone number, or leave it blank." } };
    const existing = await store.getRider(email);
    const rec = { email,
      name: String(body.name || (existing && existing.name) || "").trim().slice(0, 80),
      phone: phone || (existing && existing.phone) || "",
      vehicle: String(body.vehicle || (existing && existing.vehicle) || "").trim().slice(0, 40),
      active: body.active === undefined ? true : Boolean(body.active),
      grantedBy: user.email,
      grantedAt: existing && existing.grantedAt ? existing.grantedAt : now(),
      updatedAt: now() };
    const saved = await store.upsertRider(rec);
    return { status: 200, json: { ok: true, rider: saved, riders: await store.listRiders() } };
  }
  async function adminUpdateRider(req, body = {}) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    const existing = validEmail(email) ? await store.getRider(email) : null;
    if (!existing)
      return { status: 404, json: { ok: false, error: "No rider access record for that email." } };
    return adminGrantRider(req, { ...existing, ...body, email,
      active: body.active === undefined ? existing.active : Boolean(body.active) });
  }
  async function adminRemoveRider(req, body = {}) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    if (!validEmail(email) || !(await store.deleteRider(email)))
      return { status: 404, json: { ok: false, error: "No rider access record for that email." } };
    return { status: 200, json: { ok: true, riders: await store.listRiders() } };
  }

  /* ----- admin: customer accounts (admin-added only; this IS the gate) ----- */
  async function sendInviteMail(rec) {
    if (!mailSender) return false;
    try { await mailSender(inviteMail(env, rec.email, rec.name)); return true; }
    catch { return false; }
  }
  async function adminListCustomers(req) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    return { status: 200, json: { ok: true, customers: await store.listCustomers(),
      store: store.kind, inviteOnly, mailProvider: mailProvider(env) } };
  }
  async function adminInviteCustomer(req, body = {}) {
    const { user, error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    if (!validEmail(email))
      return { status: 400, json: { ok: false, error: "Enter the customer's valid email address." } };
    if (email === adminEmail)
      return { status: 400, json: { ok: false, error: "That is the one admin account — it already has full access." } };
    const existing = await store.getCustomer(email);
    const rec = { email,
      name: String(body.name || (existing && existing.name) || "").trim().slice(0, 80),
      status: existing && existing.status === "active" ? "active" : "invited",
      invitedBy: user.email,
      invitedAt: existing && existing.invitedAt ? existing.invitedAt : now(),
      lastInviteSentAt: existing ? existing.lastInviteSentAt : null,
      updatedAt: now() };
    let saved = await store.upsertCustomer(rec);
    const mailSent = await sendInviteMail(saved);
    if (mailSent) saved = await store.upsertCustomer({ ...saved, lastInviteSentAt: now(), updatedAt: now() });
    return { status: 200, json: { ok: true, customer: saved, customers: await store.listCustomers(),
      mailSent, mailProvider: mailProvider(env),
      note: mailSent ? "Customer added — invite email sent."
        : "Customer added — mail NOT sent (no mail provider configured or send failed). They can log in with Google now; OTP needs mail set up." } };
  }
  async function adminUpdateCustomer(req, body = {}) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    const existing = validEmail(email) ? await store.getCustomer(email) : null;
    if (!existing)
      return { status: 404, json: { ok: false, error: "No customer account for that email." } };
    const status = body.status === undefined ? existing.status : String(body.status);
    if (!["invited", "active", "deactivated"].includes(status))
      return { status: 400, json: { ok: false, error: "Invalid customer status." } };
    const saved = await store.upsertCustomer({ ...existing, status,
      name: body.name === undefined ? existing.name : String(body.name).trim().slice(0, 80),
      updatedAt: now() });
    return { status: 200, json: { ok: true, customer: saved, customers: await store.listCustomers() } };
  }
  async function adminRemoveCustomer(req, body = {}) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    if (!validEmail(email) || !(await store.deleteCustomer(email)))
      return { status: 404, json: { ok: false, error: "No customer account for that email." } };
    return { status: 200, json: { ok: true, customers: await store.listCustomers() } };
  }
  async function adminResendInvite(req, body = {}) {
    const { error } = await requireAdmin(req);
    if (error) return error;
    const email = normalizeEmail(body.email);
    const existing = validEmail(email) ? await store.getCustomer(email) : null;
    if (!existing)
      return { status: 404, json: { ok: false, error: "No customer account for that email." } };
    if (existing.status === "deactivated")
      return { status: 400, json: { ok: false, error: "Customer is deactivated — reactivate before resending." } };
    const mailSent = await sendInviteMail(existing);
    const saved = mailSent
      ? await store.upsertCustomer({ ...existing, lastInviteSentAt: now(), updatedAt: now() })
      : existing;
    return { status: 200, json: { ok: true, customer: saved, customers: await store.listCustomers(),
      mailSent, mailProvider: mailProvider(env),
      note: mailSent ? "Invite email resent." : "Mail NOT sent (no mail provider configured or send failed). Account stays added." } };
  }

  async function me(req) {
    const user = secret ? await freshUser(req) : null;
    return { status: 200, json: { ok: true, user, demo: demoOtp && !mailer, demoGoogle } };
  }
  function logout() {
    return { status: 200, json: { ok: true },
      headers: { "Set-Cookie": sessionCookie("", { secure: isProd, clear: true }) } };
  }
  return { requestOtp, verifyOtp, googleLogin, demoGoogleLogin, config, me, logout,
    adminListRiders, adminGrantRider, adminUpdateRider, adminRemoveRider,
    adminListCustomers, adminInviteCustomer, adminUpdateCustomer, adminRemoveCustomer,
    adminResendInvite, hasCustomerAccess, customerAccessState, inviteOnly,
    resolveRole, freshUser, requireAdmin, demoOtp, demoGoogle, adminEmail,
    googleEnabled: Boolean(googleClientId), storeKind: store.kind,
    mailConfigured: Boolean(mailer), mailProvider: mailProvider(env) !== "none" ? mailProvider(env) : (mailer ? "custom" : "none"),
    authSecretConfigured: Boolean(env.AUTH_SECRET), configured: configured() };
}

/* ---------------- HTTP plumbing (Vercel + local server) ---------------- */
let defaultService;
const service = () => (defaultService ||= createAuthService());
function clientIp(req) {
  const fwd = String((req.headers && req.headers["x-forwarded-for"]) || "").split(",")[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || "unknown";
}
async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) throw Object.assign(new Error("too large"), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return {}; }
}
function send(res, result) {
  res.statusCode = result.status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(result.headers || {})) res.setHeader(k, v);
  res.end(JSON.stringify(result.json));
}
const handler = fn => async (req, res) => {
  try {
    const svc = service();
    if (fn === "me" || fn === "config") {
      if (req.method !== "GET")
        return send(res, { status: 405, json: { ok: false, error: "Method not allowed." } });
      return send(res, fn === "me" ? await svc.me(req) : svc.config());
    }
    if (fn === "admin-customers") {
      if (req.method === "GET") return send(res, await svc.adminListCustomers(req));
      const body = await readBody(req).catch(() => ({}));
      if (req.method === "POST" && body.action === "resend")
        return send(res, await svc.adminResendInvite(req, body));
      if (req.method === "POST") return send(res, await svc.adminInviteCustomer(req, body));
      if (req.method === "PATCH") return send(res, await svc.adminUpdateCustomer(req, body));
      if (req.method === "DELETE") {
        const q = new URL(req.url || "", "http://localhost").searchParams.get("email");
        return send(res, await svc.adminRemoveCustomer(req, { email: body.email || q }));
      }
      return send(res, { status: 405, json: { ok: false, error: "Method not allowed." } });
    }
    if (fn === "admin-riders") {
      if (req.method === "GET") return send(res, await svc.adminListRiders(req));
      const body = await readBody(req).catch(() => ({}));
      if (req.method === "POST") return send(res, await svc.adminGrantRider(req, body));
      if (req.method === "PATCH") return send(res, await svc.adminUpdateRider(req, body));
      if (req.method === "DELETE") {
        const q = new URL(req.url || "", "http://localhost").searchParams.get("email");
        return send(res, await svc.adminRemoveRider(req, { email: body.email || q }));
      }
      return send(res, { status: 405, json: { ok: false, error: "Method not allowed." } });
    }
    if (req.method !== "POST")
      return send(res, { status: 405, json: { ok: false, error: "Method not allowed." } });
    if (fn === "logout") return send(res, svc.logout());
    const body = await readBody(req);
    if (fn === "request-otp") return send(res, await svc.requestOtp(body.email, clientIp(req)));
    if (fn === "verify-otp") return send(res, await svc.verifyOtp(body.email, body.otp));
    if (fn === "google") return send(res, await svc.googleLogin(body.credential, clientIp(req)));
    if (fn === "demo-google") return send(res, await svc.demoGoogleLogin(body.email, body.name));
    return send(res, { status: 404, json: { ok: false, error: "Not found." } });
  } catch (err) {
    return send(res, { status: err.status || 500,
      json: { ok: false, error: err.status === 413 ? "Request too large." : "Something went wrong. Please try again." } });
  }
};

module.exports = { createAuthService, memoryStore, hashOtp, signSession, verifySession,
  normalizeEmail, validEmail, handler, COOKIE_NAME, OTP_TTL_MS, MAX_ATTEMPTS, RESEND_COOLDOWN_MS,
  DEFAULT_ADMIN_EMAIL, ROLES, service, send, readBody, clientIp,
  mailProvider, resendPayload, smtpConfigured, makeMailer, makeMailSender,
  inviteMail, appUrl };
