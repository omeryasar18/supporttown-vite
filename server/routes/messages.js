import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { createLimiter } from "../lib/rateLimit.js";
import { publicUser, requireUser } from "../auth.js";
import { checkMessage, isNewAccount } from "../safety.js";
import { DAY } from "../constants.js";

const messageLimiter = createLimiter({ windowMs: 60 * 1000, max: 20 }); // 20 messages / minute
const NEW_CONTACTS_PER_DAY = { newAccount: 3, regular: 20 };

const formatMessage = (row, meId) => ({
  id: row.id,
  fromMe: row.sender_id === meId,
  body: row.body,
  flags: row.flags ? row.flags.split(",") : [],
  createdAt: row.created_at,
  readAt: row.read_at,
});

export default function messageRoutes(router, db) {
  const isBlocked = (blocker, blocked) =>
    Boolean(db.prepare("SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?").get(blocker, blocked));

  const getOther = (id) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(v.id(id));
    if (!user) throw new HttpError(404, "Member not found.");
    return user;
  };

  // Conversation list
  router.get("/api/messages", (req) => {
    const me = requireUser(req).id;
    const others = db
      .prepare(
        `SELECT other_id, MAX(created_at) AS last_at FROM (
           SELECT recipient_id AS other_id, created_at FROM messages WHERE sender_id = ?
           UNION ALL
           SELECT sender_id AS other_id, created_at FROM messages WHERE recipient_id = ?
         ) GROUP BY other_id ORDER BY last_at DESC`
      )
      .all(me, me);

    const lastMessage = db.prepare(
      `SELECT * FROM messages WHERE (sender_id = $a AND recipient_id = $b) OR (sender_id = $b AND recipient_id = $a)
       ORDER BY id DESC LIMIT 1`
    );
    const unread = db.prepare(
      "SELECT COUNT(*) AS n FROM messages WHERE sender_id = ? AND recipient_id = ? AND read_at IS NULL"
    );
    const userById = db.prepare("SELECT * FROM users WHERE id = ?");

    const conversations = others.map(({ other_id }) => {
      const other = userById.get(other_id);
      const last = lastMessage.get({ a: me, b: other_id });
      return {
        user: publicUser(other),
        lastMessage: formatMessage(last, me),
        unread: unread.get(other_id, me).n,
        blockedByMe: isBlocked(me, other_id),
      };
    });
    return { conversations };
  });

  router.get("/api/messages/unread", (req) => {
    const me = requireUser(req).id;
    const { n } = db
      .prepare(
        `SELECT COUNT(*) AS n FROM messages WHERE recipient_id = ? AND read_at IS NULL
         AND sender_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)`
      )
      .get(me, me);
    return { count: n };
  });

  // One conversation (marks incoming messages as read)
  router.get("/api/messages/:userId", (req) => {
    const me = requireUser(req).id;
    const other = getOther(req.params.userId);
    if (other.id === me) throw new HttpError(400, "You can't message yourself.");

    const rows = db
      .prepare(
        `SELECT * FROM messages WHERE (sender_id = $me AND recipient_id = $other) OR (sender_id = $other AND recipient_id = $me)
         ORDER BY id DESC LIMIT 500`
      )
      .all({ me, other: other.id })
      .reverse();
    db.prepare("UPDATE messages SET read_at = ? WHERE sender_id = ? AND recipient_id = ? AND read_at IS NULL").run(
      Date.now(),
      other.id,
      me
    );

    return {
      user: publicUser(other),
      suspended: Boolean(other.is_suspended),
      blockedByMe: isBlocked(me, other.id),
      blockedMe: isBlocked(other.id, me),
      messages: rows.map((row) => formatMessage(row, me)),
    };
  });

  router.post("/api/messages/:userId", async (req, res) => {
    const sender = requireUser(req);
    const other = getOther(req.params.userId);
    if (other.id === sender.id) throw new HttpError(400, "You can't message yourself.");
    if (other.is_suspended) throw new HttpError(403, "This member's account is suspended.");
    if (isBlocked(sender.id, other.id)) throw new HttpError(403, "You blocked this member. Unblock them to send a message.");
    if (isBlocked(other.id, sender.id)) throw new HttpError(403, "You can't message this member.");

    const body = await readJson(req);
    const text = v.text(body.body, "Message", { min: 1, max: 1000 });
    const flags = checkMessage(text);

    if (messageLimiter.isLimited(sender.id)) throw new HttpError(429, "You're sending messages too fast. Please slow down.");

    // Limit how many new people an account can contact per day (stops spam/scam waves)
    const hasHistory = db
      .prepare("SELECT 1 FROM messages WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?) LIMIT 1")
      .get(sender.id, other.id, other.id, sender.id);
    if (!hasHistory) {
      const { n } = db
        .prepare(
          `SELECT COUNT(*) AS n FROM (
             SELECT recipient_id, MIN(created_at) AS first_at FROM messages WHERE sender_id = ? GROUP BY recipient_id
           ) WHERE first_at > ?`
        )
        .get(sender.id, Date.now() - DAY);
      const limit = isNewAccount(sender) ? NEW_CONTACTS_PER_DAY.newAccount : NEW_CONTACTS_PER_DAY.regular;
      if (n >= limit) {
        throw new HttpError(
          429,
          isNewAccount(sender)
            ? `New members can start up to ${limit} new conversations per day.`
            : `You can start up to ${limit} new conversations per day.`
        );
      }
    }

    messageLimiter.hit(sender.id);
    const { lastInsertRowid } = db
      .prepare("INSERT INTO messages (sender_id, recipient_id, body, flags, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(sender.id, other.id, text, flags.join(","), Date.now());

    res.statusCode = 201;
    const row = db.prepare("SELECT * FROM messages WHERE id = ?").get(Number(lastInsertRowid));
    return { message: formatMessage(row, sender.id) };
  });
}
