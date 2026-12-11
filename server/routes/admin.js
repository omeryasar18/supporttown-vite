import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { requireAdmin } from "../auth.js";

function readBoolean(body, field) {
  if (typeof body[field] !== "boolean") throw new HttpError(400, `${field} must be true or false.`);
  return body[field];
}

export default function adminRoutes(router, db) {
  router.get("/api/admin/summary", (req) => {
    requireAdmin(req);
    return {
      members: db.prepare("SELECT COUNT(*) AS n FROM users WHERE is_suspended = 0").get().n,
      suspended: db.prepare("SELECT COUNT(*) AS n FROM users WHERE is_suspended = 1").get().n,
      openReports: db.prepare("SELECT COUNT(*) AS n FROM reports WHERE resolved_at IS NULL").get().n,
      hiddenPosts: db.prepare("SELECT COUNT(*) AS n FROM posts WHERE is_hidden = 1").get().n,
      hiddenEvents: db.prepare("SELECT COUNT(*) AS n FROM events WHERE is_hidden = 1").get().n,
    };
  });

  router.get("/api/admin/reports", (req) => {
    requireAdmin(req);
    const reports = db.prepare(
      `SELECT r.id, r.target_type, r.target_id, r.reason, r.details, r.created_at, r.resolved_at,
         reporter.name AS reporter_name,
         CASE r.target_type
           WHEN 'post' THEN (SELECT title FROM posts WHERE id = r.target_id)
           WHEN 'event' THEN (SELECT title FROM events WHERE id = r.target_id)
           WHEN 'user' THEN (SELECT name FROM users WHERE id = r.target_id)
           ELSE 'Private message'
         END AS target_label
       FROM reports r
       JOIN users reporter ON reporter.id = r.reporter_id
       ORDER BY r.created_at DESC
       LIMIT 200`
    ).all();
    return {
      reports: reports.map((report) => ({
        id: report.id,
        targetType: report.target_type,
        targetId: report.target_id,
        targetLabel: report.target_label || "Unavailable content",
        reason: report.reason,
        details: report.details,
        reporterName: report.reporter_name,
        createdAt: report.created_at,
        resolvedAt: report.resolved_at,
      })),
    };
  });

  router.get("/api/admin/content", (req) => {
    requireAdmin(req);
    const posts = db.prepare(
      `SELECT p.id, p.type, p.title, p.is_hidden, p.created_at, u.name AS author_name
       FROM posts p JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT 200`
    ).all();
    const events = db.prepare(
      `SELECT e.id, e.title, e.is_hidden, e.starts_at, e.created_at, u.name AS organizer_name
       FROM events e JOIN users u ON u.id = e.user_id
       ORDER BY e.created_at DESC LIMIT 200`
    ).all();

    return {
      posts: posts.map((post) => ({
        id: post.id,
        type: post.type,
        title: post.title,
        author: post.author_name,
        hidden: Boolean(post.is_hidden),
        createdAt: post.created_at,
      })),
      events: events.map((event) => ({
        id: event.id,
        title: event.title,
        organizer: event.organizer_name,
        hidden: Boolean(event.is_hidden),
        startsAt: event.starts_at,
        createdAt: event.created_at,
      })),
    };
  });

  router.get("/api/admin/users", (req) => {
    requireAdmin(req);
    const users = db.prepare(
      `SELECT id, name, email, neighborhood, role, is_suspended, created_at
       FROM users
       ORDER BY created_at DESC LIMIT 500`
    ).all();
    return {
      users: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        neighborhood: user.neighborhood,
        role: user.role,
        suspended: Boolean(user.is_suspended),
        createdAt: user.created_at,
      })),
    };
  });

  router.patch("/api/admin/reports/:id", async (req) => {
    requireAdmin(req);
    const id = v.id(req.params.id);
    const body = await readJson(req);
    const resolved = readBoolean(body, "resolved");
    const result = db.prepare("UPDATE reports SET resolved_at = ? WHERE id = ?")
      .run(resolved ? Date.now() : null, id);
    if (!result.changes) throw new HttpError(404, "Report not found.");
    return { ok: true };
  });

  router.patch("/api/admin/posts/:id", async (req) => {
    requireAdmin(req);
    const id = v.id(req.params.id);
    const body = await readJson(req);
    const hidden = readBoolean(body, "hidden");
    const result = db.prepare("UPDATE posts SET is_hidden = ? WHERE id = ?").run(Number(hidden), id);
    if (!result.changes) throw new HttpError(404, "Post not found.");
    return { ok: true };
  });

  router.patch("/api/admin/events/:id", async (req) => {
    requireAdmin(req);
    const id = v.id(req.params.id);
    const body = await readJson(req);
    const hidden = readBoolean(body, "hidden");
    const result = db.prepare("UPDATE events SET is_hidden = ? WHERE id = ?").run(Number(hidden), id);
    if (!result.changes) throw new HttpError(404, "Event not found.");
    return { ok: true };
  });

  router.patch("/api/admin/users/:id", async (req) => {
    const admin = requireAdmin(req);
    const id = v.id(req.params.id);
    if (id === admin.id) throw new HttpError(400, "You can't suspend your own account.");

    const body = await readJson(req);
    const suspended = readBoolean(body, "suspended");
    const target = db.prepare("SELECT role FROM users WHERE id = ?").get(id);
    if (!target) throw new HttpError(404, "Member not found.");
    if (target.role === "admin") throw new HttpError(403, "Administrator accounts can't be suspended here.");

    db.prepare("UPDATE users SET is_suspended = ? WHERE id = ?").run(Number(suspended), id);
    if (suspended) db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
    return { ok: true };
  });
}
