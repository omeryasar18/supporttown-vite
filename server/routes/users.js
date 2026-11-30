import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { publicUser, requireUser, selfUser } from "../auth.js";
import { assertSafePublicText } from "../safety.js";
import { listPosts } from "./posts.js";

export default function userRoutes(router, db) {
  router.patch("/api/users/me", async (req) => {
    const user = requireUser(req);
    const body = await readJson(req);
    const bio = v.text(body.bio, "Bio", { max: 300 });
    const neighborhood = v.text(body.neighborhood, "Neighborhood", { max: 60 });
    assertSafePublicText(`${bio}\n${neighborhood}`, user);

    db.prepare("UPDATE users SET bio = ?, neighborhood = ? WHERE id = ?").run(bio, neighborhood, user.id);
    return { user: selfUser(db.prepare("SELECT * FROM users WHERE id = ?").get(user.id)) };
  });

  router.get("/api/users/:id", (req) => {
    const id = v.id(req.params.id);
    const meId = req.user?.id ?? 0;
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
    if (!user || user.is_suspended) throw new HttpError(404, "Member not found.");

    const helped = db.prepare("SELECT COUNT(*) AS n FROM posts WHERE helper_id = ? AND status = 'resolved'").get(id).n;
    const blockedByMe = Boolean(db.prepare("SELECT 1 FROM blocks WHERE blocker_id = ? AND blocked_id = ?").get(meId, id));
    const posts = listPosts(db, meId, id);

    return { user: publicUser(user), stats: { helped, posts: posts.length }, posts, blockedByMe, isMe: meId === id };
  });

  // Block / unblock (toggle)
  router.post("/api/users/:id/block", (req) => {
    const me = requireUser(req);
    const id = v.id(req.params.id);
    if (id === me.id) throw new HttpError(400, "You can't block yourself.");
    if (!db.prepare("SELECT 1 FROM users WHERE id = ?").get(id)) throw new HttpError(404, "Member not found.");

    const del = db.prepare("DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?").run(me.id, id);
    if (!del.changes) db.prepare("INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)").run(me.id, id, Date.now());
    return { blocked: !del.changes };
  });
}
