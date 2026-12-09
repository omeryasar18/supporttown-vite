import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { requireUser } from "../auth.js";

const HIDE_CONTENT_AT = 3; // distinct reporters → post/event hidden automatically
const SUSPEND_USER_AT = 5; // distinct reporters about a member or their content → account suspended

const REASONS = ["scam", "spam", "harassment", "inappropriate", "other"];

export default function reportRoutes(router, db) {
  // Returns the owner of the reported thing, or throws if it doesn't exist / isn't reportable
  const findOwner = (type, id, reporter) => {
    if (type === "user") return db.prepare("SELECT id FROM users WHERE id = ?").get(id)?.id;
    if (type === "post") return db.prepare("SELECT user_id FROM posts WHERE id = ?").get(id)?.user_id;
    if (type === "event") return db.prepare("SELECT user_id FROM events WHERE id = ?").get(id)?.user_id;
    // Messages: only the recipient can report them
    return db.prepare("SELECT sender_id FROM messages WHERE id = ? AND recipient_id = ?").get(id, reporter)?.sender_id;
  };

  router.post("/api/reports", async (req, res) => {
    const reporter = requireUser(req);
    const body = await readJson(req);
    const targetType = v.oneOf(body.targetType, "report type", ["post", "event", "user", "message"]);
    const targetId = v.id(body.targetId);
    const reason = v.oneOf(body.reason, "reason", REASONS);
    const details = v.text(body.details, "Details", { max: 500 });

    const ownerId = findOwner(targetType, targetId, reporter.id);
    if (!ownerId) throw new HttpError(404, "The reported content was not found.");
    if (ownerId === reporter.id) throw new HttpError(400, "You can't report yourself.");

    try {
      db.prepare(
        "INSERT INTO reports (reporter_id, target_type, target_id, reason, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(reporter.id, targetType, targetId, reason, details, Date.now());
    } catch {
      throw new HttpError(409, "You have already reported this.");
    }

    // Auto-moderation
    const reportersOf = (type, id) =>
      db.prepare("SELECT COUNT(DISTINCT reporter_id) AS n FROM reports WHERE target_type = ? AND target_id = ?").get(type, id).n;

    if (targetType === "post" && reportersOf("post", targetId) >= HIDE_CONTENT_AT) {
      db.prepare("UPDATE posts SET is_hidden = 1 WHERE id = ?").run(targetId);
    }
    if (targetType === "event" && reportersOf("event", targetId) >= HIDE_CONTENT_AT) {
      db.prepare("UPDATE events SET is_hidden = 1 WHERE id = ?").run(targetId);
    }

    const { n } = db
      .prepare(
        `SELECT COUNT(DISTINCT reporter_id) AS n FROM reports
         WHERE (target_type = 'user'    AND target_id = $u)
            OR (target_type = 'post'    AND target_id IN (SELECT id FROM posts    WHERE user_id   = $u))
            OR (target_type = 'event'   AND target_id IN (SELECT id FROM events   WHERE user_id   = $u))
            OR (target_type = 'message' AND target_id IN (SELECT id FROM messages WHERE sender_id = $u))`
      )
      .get({ u: ownerId });
    if (n >= SUSPEND_USER_AT) {
      db.prepare("UPDATE users SET is_suspended = 1 WHERE id = ?").run(ownerId);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(ownerId);
    }

    // A scam report on a member or message also blocks them for the reporter
    if (reason === "scam" && (targetType === "user" || targetType === "message")) {
      db.prepare("INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)").run(
        reporter.id,
        ownerId,
        Date.now()
      );
    }

    res.statusCode = 201;
    return { ok: true };
  });
}
