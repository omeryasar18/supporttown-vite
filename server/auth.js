// Password hashing (scrypt) and cookie-based sessions
import crypto from "node:crypto";
import { HttpError, setCookie } from "./lib/http.js";
import { isNewAccount } from "./safety.js";
import { DAY } from "./constants.js";

export const SESSION_COOKIE = "st_session";
const SESSION_DAYS = 7;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  const [, saltHex, hashHex] = stored.split("$");
  const hash = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64);
  const expected = Buffer.from(hashHex, "hex");
  return hash.length === expected.length && crypto.timingSafeEqual(hash, expected);
}

// Only a SHA-256 hash of the session token is stored in the database
export const hashToken = (value) => crypto.createHash("sha256").update(value).digest("hex");

export function createSession(db, userId, res) {
  const token = crypto.randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    hashToken(token),
    userId,
    Date.now() + SESSION_DAYS * DAY
  );
  setCookie(res, SESSION_COOKIE, token, SESSION_DAYS * 24 * 60 * 60);
}

export function getSessionUser(db, token) {
  if (!token) return null;
  const user = db
    .prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.email_verified = 1")
    .get(hashToken(token), Date.now());
  return user ?? null;
}

export function destroySession(db, token, res) {
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  setCookie(res, SESSION_COOKIE, "", 0);
}

export function requireUser(req) {
  if (!req.user) throw new HttpError(401, "Please log in first.");
  if (req.user.is_suspended) throw new HttpError(403, "Your account has been suspended after multiple reports.");
  return req.user;
}

export function requireAdmin(req) {
  const user = requireUser(req);
  if (user.role !== "admin") throw new HttpError(403, "Administrator access required.");
  return user;
}

export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  neighborhood: u.neighborhood,
  bio: u.bio,
  createdAt: u.created_at,
  isNew: isNewAccount(u),
});

export const selfUser = (u) => ({ ...publicUser(u), email: u.email, role: u.role });
