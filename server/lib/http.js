// Small HTTP helpers built on Node's own http module (no Express needed).
import fs from "node:fs";
import path from "node:path";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

const MAX_BODY_BYTES = 20 * 1024;

// Reads a JSON request body (max 20 KB unless the route allows more, e.g. for photos)
export function readJson(req, { maxBytes = MAX_BODY_BYTES } = {}) {
  return new Promise((resolve, reject) => {
    if (!(req.headers["content-type"] || "").includes("application/json")) {
      reject(new HttpError(415, "Expected a JSON body."));
      return;
    }
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (tooLarge) {
        // Keep reading a little so the client still gets the 413 answer; give up on huge bodies
        if (size > maxBytes * 4) req.destroy();
        return;
      }
      if (size > maxBytes) {
        tooLarge = true;
        chunks.length = 0;
        reject(new HttpError(413, "Request is too large."));
      } else {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      if (tooLarge) return;
      try {
        const data = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
        resolve(data);
      } catch {
        reject(new HttpError(400, "Invalid JSON."));
      }
    });
    req.on("error", reject);
  });
}

export function parseCookies(header = "") {
  const cookies = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    try {
      cookies[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      /* ignore malformed cookie */
    }
  }
  return cookies;
}

export function setCookie(res, name, value, maxAgeSeconds) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSeconds}`];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "geolocation=(self), camera=(), microphone=()");
}

// Minimal router: router.get("/api/posts/:id", handler)
export const NOT_FOUND = Symbol("not found");

export class Router {
  #routes = [];

  #add(method, pattern, handlers) {
    const keys = [];
    const source = pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.#routes.push({ method, regex: new RegExp(`^${source}$`), keys, handlers });
  }

  get(pattern, ...handlers) { this.#add("GET", pattern, handlers); }
  post(pattern, ...handlers) { this.#add("POST", pattern, handlers); }
  patch(pattern, ...handlers) { this.#add("PATCH", pattern, handlers); }
  delete(pattern, ...handlers) { this.#add("DELETE", pattern, handlers); }

  async handle(req, res, pathname) {
    for (const route of this.#routes) {
      if (route.method !== req.method) continue;
      const match = route.regex.exec(pathname);
      if (!match) continue;
      req.params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      let result;
      for (const handler of route.handlers) result = await handler(req, res);
      return result;
    }
    return NOT_FOUND;
  }
}

// Serves the built React app from dist/ (production)
const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".woff2": "font/woff2",
};

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: https://*.tile.openstreetmap.org",
  "connect-src 'self' https://nominatim.openstreetmap.org https://api.open-meteo.com",
  "style-src 'self' 'unsafe-inline'",
  "frame-ancestors 'none'",
].join("; ");

export function serveStatic(req, res, pathname, root) {
  if (!fs.existsSync(root)) {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("supportTown API is running.\nOpen the website with `npm run dev`, or run `npm run build` first.");
    return;
  }
  let file;
  try {
    file = path.join(root, path.normalize(decodeURIComponent(pathname)));
  } catch {
    file = "";
  }
  if (!file.startsWith(root)) {
    res.writeHead(404);
    res.end();
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html"); // SPA fallback
  res.writeHead(200, {
    "Content-Type": CONTENT_TYPES[path.extname(file)] || "application/octet-stream",
    "Content-Security-Policy": CSP,
  });
  fs.createReadStream(file).pipe(res);
}
