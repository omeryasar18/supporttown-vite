// supportTown API server (Node.js http + SQLite, no extra packages)
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openDb } from "./db.js";
import { applySecurityHeaders, HttpError, NOT_FOUND, parseCookies, Router, sendJson, serveStatic } from "./lib/http.js";
import { getSessionUser, SESSION_COOKIE } from "./auth.js";
import authRoutes from "./routes/auth.js";
import postRoutes from "./routes/posts.js";
import eventRoutes from "./routes/events.js";
import messageRoutes from "./routes/messages.js";
import userRoutes from "./routes/users.js";
import reportRoutes from "./routes/reports.js";
import adminRoutes from "./routes/admin.js";

const DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");

export function createApp(db) {
  const router = new Router();
  authRoutes(router, db);
  postRoutes(router, db);
  eventRoutes(router, db);
  messageRoutes(router, db);
  userRoutes(router, db);
  reportRoutes(router, db);
  adminRoutes(router, db);

  router.get("/api/stats", () => ({
    members: db.prepare("SELECT COUNT(*) AS n FROM users WHERE is_suspended = 0").get().n,
    helped: db.prepare("SELECT COUNT(*) AS n FROM posts WHERE type = 'need' AND status = 'resolved'").get().n,
    events: db.prepare("SELECT COUNT(*) AS n FROM events WHERE is_hidden = 0 AND starts_at > ?").get(Date.now()).n,
  }));

  return async function handle(req, res) {
    applySecurityHeaders(res);
    const url = new URL(req.url, "http://localhost");

    if (!url.pathname.startsWith("/api/")) {
      serveStatic(req, res, url.pathname, DIST_DIR);
      return;
    }

    try {
      // CSRF protection: browsers can't add this custom header to cross-site requests
      if (req.method !== "GET" && req.headers["x-requested-with"] !== "supportTown") {
        throw new HttpError(403, "Request blocked.");
      }
      req.ip = req.socket.remoteAddress || "unknown";
      req.cookies = parseCookies(req.headers.cookie);
      req.user = getSessionUser(db, req.cookies[SESSION_COOKIE]);

      const result = await router.handle(req, res, url.pathname);
      if (result === NOT_FOUND) throw new HttpError(404, "Not found.");
      if (res.headersSent) return; // the route already sent a file (photos)
      sendJson(res, res.statusCode || 200, result);
    } catch (err) {
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message });
      } else {
        console.error(err);
        sendJson(res, 500, { error: "Something went wrong on the server." });
      }
    }
  };
}

export function startServer({ port = Number(process.env.PORT) || 3000, db = openDb() } = {}) {
  const server = http.createServer(createApp(db));
  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`  ➜  API:      http://localhost:${port}/api`);
      resolve(server);
    });
  });
}

// Reads settings such as RESEND_API_KEY from a .env file in the project folder, if there is one
export function loadEnv() {
  try {
    process.loadEnvFile(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".env"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

// `node server/index.js` → start the server directly
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  loadEnv();
  startServer();
}
