import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { createLimiter } from "../lib/rateLimit.js";
import { createSession, destroySession, hashPassword, hashToken, selfUser, SESSION_COOKIE, verifyPassword } from "../auth.js";
import { assertEmailConfigured, sendVerificationEmail, skipEmailVerification } from "../email.js";
import crypto from "node:crypto";

const registerLimiter = createLimiter({ windowMs: 60 * 60 * 1000, max: 5 }); // 5 accounts / hour / IP
const loginFailures = createLimiter({ windowMs: 15 * 60 * 1000, max: 5 }); // 5 wrong passwords / 15 min
const verificationLimiter = createLimiter({ windowMs: 60 * 60 * 1000, max: 5 });
const verificationIpLimiter = createLimiter({ windowMs: 60 * 60 * 1000, max: 10 });
const VERIFICATION_LIFETIME = 24 * 60 * 60 * 1000;

async function issueVerification(db, user) {
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM email_verifications WHERE expires_at <= ?").run(Date.now());
  db.prepare("INSERT OR REPLACE INTO email_verifications (user_id, token_hash, expires_at) VALUES (?, ?, ?)")
    .run(user.id, hashToken(token), Date.now() + VERIFICATION_LIFETIME);
  try {
    await sendVerificationEmail({ email: user.email, name: user.name, token });
  } catch (error) {
    db.prepare("DELETE FROM email_verifications WHERE user_id = ? AND token_hash = ?").run(user.id, hashToken(token));
    throw error;
  }
}

export default function authRoutes(router, db) {
  router.post("/api/auth/register", async (req, res) => {
    const body = await readJson(req);

    // Honeypot: real users never see or fill this field, bots usually do
    if (body.website) throw new HttpError(400, "Registration failed.");
    if (registerLimiter.isLimited(req.ip)) {
      throw new HttpError(429, "Too many sign-ups from this network. Please try again later.");
    }

    const name = v.text(body.name, "Name", { min: 2, max: 40 });
    const email = v.email(body.email);
    const password = v.password(body.password);
    const neighborhood = v.text(body.neighborhood, "Neighborhood", { max: 60 });

    const devMode = skipEmailVerification();
    if (!devMode) assertEmailConfigured();
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      throw new HttpError(409, "An account with this email already exists.");
    }

    const { lastInsertRowid } = db
      .prepare("INSERT INTO users (name, email, password_hash, neighborhood, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(name, email, hashPassword(password), neighborhood, Date.now());
    registerLimiter.hit(req.ip);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(lastInsertRowid));

    if (devMode) {
      db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(user.id);
      createSession(db, user.id, res);
      console.log(`  [dev] Email not configured, ${user.email} verified automatically.`);
      res.statusCode = 201;
      return { user: selfUser({ ...user, email_verified: 1 }) };
    }

    await issueVerification(db, user);

    res.statusCode = 201;
    return { email: user.email };
  });

  router.post("/api/auth/resend-verification", async (req) => {
    const body = await readJson(req);
    const email = v.email(body.email);
    const key = `${req.ip}|${email}`;
    if (verificationLimiter.isLimited(key) || verificationIpLimiter.isLimited(req.ip)) {
      throw new HttpError(429, "Too many requests. Please wait before trying again.");
    }
    verificationLimiter.hit(key);
    verificationIpLimiter.hit(req.ip);

    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (user && !user.email_verified) {
      assertEmailConfigured();
      await issueVerification(db, user);
    }
    return { ok: true };
  });

  router.post("/api/auth/verify", async (req, res) => {
    const body = await readJson(req);
    const token = v.text(body.token, "Verification link", { min: 20, max: 100 });
    const verification = db.prepare("SELECT user_id, used_at FROM email_verifications WHERE token_hash = ? AND expires_at > ?")
      .get(hashToken(token), Date.now());
    if (!verification) throw new HttpError(400, "This verification link is invalid or has expired.");
    if (verification.used_at) return { verified: true, alreadyVerified: true };

    db.prepare("UPDATE users SET email_verified = 1 WHERE id = ?").run(verification.user_id);
    db.prepare("UPDATE email_verifications SET used_at = ? WHERE user_id = ?").run(Date.now(), verification.user_id);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(verification.user_id);
    createSession(db, user.id, res);
    return { user: selfUser(user) };
  });

  router.post("/api/auth/login", async (req, res) => {
    const body = await readJson(req);
    const email = v.email(body.email);
    const key = `${req.ip}|${email}`;

    if (loginFailures.isLimited(key)) {
      throw new HttpError(429, "Too many failed attempts. Please wait 15 minutes and try again.");
    }

    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (!user || typeof body.password !== "string" || !verifyPassword(body.password, user.password_hash)) {
      loginFailures.hit(key);
      throw new HttpError(401, "Incorrect email or password.");
    }
    if (user.is_suspended) {
      throw new HttpError(403, "This account has been suspended after multiple reports.");
    }
    if (!user.email_verified) {
      throw new HttpError(403, "Please verify your email before logging in.");
    }

    loginFailures.reset(key);
    createSession(db, user.id, res);
    return { user: selfUser(user) };
  });

  router.post("/api/auth/logout", (req, res) => {
    destroySession(db, req.cookies[SESSION_COOKIE], res);
    return { ok: true };
  });

  router.get("/api/auth/me", (req) => ({ user: req.user ? selfUser(req.user) : null }));
}
