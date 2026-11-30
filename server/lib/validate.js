import { HttpError } from "./http.js";

// Trimmed string with length limits
export function text(value, field, { min = 0, max }) {
  const v = typeof value === "string" ? value.trim() : "";
  if (v.length < min) {
    throw new HttpError(400, min <= 1 ? `${field} is required.` : `${field} must be at least ${min} characters.`);
  }
  if (v.length > max) throw new HttpError(400, `${field} must be at most ${max} characters.`);
  return v;
}

export function email(value) {
  const v = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (v.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
    throw new HttpError(400, "Please enter a valid email address.");
  }
  return v;
}

export function password(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 100) {
    throw new HttpError(400, "Password must be 8–100 characters long.");
  }
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    throw new HttpError(400, "Password must contain at least one letter and one number.");
  }
  return value;
}

export function oneOf(value, field, options) {
  if (!options.includes(value)) throw new HttpError(400, `Invalid ${field}.`);
  return value;
}

export function id(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, "Not found.");
  return n;
}

export function coords(lat, lng, fallback) {
  const a = Number(lat);
  const b = Number(lng);
  if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180) return { lat: a, lng: b };
  return fallback;
}
