export const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Haversine formula: distance between two coordinates (meters)
export function distanceMeters(a, b) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const formatDistance = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m / 10) * 10 + " m");

import { currentLocale } from "../i18n/index.js";

// Dates follow the selected language (en-GB, tr-TR, bs-BA)
export const formatDate = (iso) =>
  new Intl.DateTimeFormat(currentLocale(), { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export function timeAgo(ts) {
  const rtf = new Intl.RelativeTimeFormat(currentLocale(), { numeric: "auto" });
  const mins = Math.round((ts - Date.now()) / 60000);
  if (Math.abs(mins) < 60) return rtf.format(mins, "minute");
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  return rtf.format(Math.round(hours / 24), "day");
}

export const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const offsetToLatLng = (center, o) => ({ lat: center.lat + o.dLat, lng: center.lng + o.dLng });

export const randomOffset = () => ({ dLat: (Math.random() - 0.5) * 0.009, dLng: (Math.random() - 0.5) * 0.009 });

// WMO weather codes → [icon, translation key]
export function weatherInfo(code) {
  if (code === 0) return ["☀️", "weather.clear"];
  if (code <= 3) return ["⛅", "weather.partly"];
  if (code <= 48) return ["🌫️", "weather.fog"];
  if (code <= 67) return ["🌧️", "weather.rain"];
  if (code <= 77) return ["❄️", "weather.snow"];
  if (code <= 82) return ["🌦️", "weather.showers"];
  return ["⛈️", "weather.storm"];
}
