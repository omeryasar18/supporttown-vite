// Post photos: stored as files in server/data/photos, the database only keeps the file name
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HttpError } from "./lib/http.js";

export const PHOTO_DIR = process.env.SUPPORTTOWN_PHOTO_DIR
  || path.join(path.dirname(fileURLToPath(import.meta.url)), "data", "photos");
export const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;

const TYPES = {
  jpg: { mime: "image/jpeg", isValid: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { mime: "image/png", isValid: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  webp: { mime: "image/webp", isValid: (b) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
};
const EXT_BY_MIME = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const NAME_PATTERN = /^[a-f0-9]{32}\.(jpg|png|webp)$/;

// Accepts a data URL ("data:image/jpeg;base64,...") and saves it; returns the new file name
export function savePhoto(dataUrl) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl));
  if (!match) throw new HttpError(400, "Photos must be JPEG, PNG or WebP images.");
  const ext = EXT_BY_MIME[match[1]];
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > MAX_PHOTO_BYTES) throw new HttpError(413, "The photo is too large (max 1.5 MB).");
  // Check the file's real content, not just what the browser claims it is
  if (bytes.length < 12 || !TYPES[ext].isValid(bytes)) throw new HttpError(400, "This file is not a valid image.");

  fs.mkdirSync(PHOTO_DIR, { recursive: true });
  const name = `${crypto.randomBytes(16).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(PHOTO_DIR, name), bytes);
  return name;
}

export function deletePhoto(name) {
  if (!name || !NAME_PATTERN.test(name)) return;
  fs.rmSync(path.join(PHOTO_DIR, name), { force: true });
}

export const photoUrl = (name) => (name ? `/api/photos/${name}` : null);

// GET /api/photos/:name — streams the file itself (not JSON)
export function servePhoto(res, name) {
  if (!NAME_PATTERN.test(name)) throw new HttpError(404, "Photo not found.");
  const file = path.join(PHOTO_DIR, name);
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    throw new HttpError(404, "Photo not found.");
  }
  res.writeHead(200, {
    "Content-Type": TYPES[name.split(".").pop()].mime,
    "Content-Length": stat.size,
    "Cache-Control": "public, max-age=31536000, immutable", // names are random, so a file never changes
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  fs.createReadStream(file).pipe(res);
}
