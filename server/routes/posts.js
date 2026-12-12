import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { requireUser } from "../auth.js";
import { assertSafePublicText, isNewAccount, jitter } from "../safety.js";
import { CATEGORY_KEYS, DAY, DEFAULT_LOC } from "../constants.js";
import { deletePhoto, MAX_PHOTO_BYTES, photoUrl, savePhoto, servePhoto } from "../photos.js";

const POSTS_PER_DAY = 5;

// Hides hidden posts, suspended authors and anyone blocked in either direction
const SELECT_POSTS = `
  SELECT p.*, u.name AS author_name, u.created_at AS author_created_at, h.name AS helper_name,
    (SELECT COUNT(*) FROM post_supports s WHERE s.post_id = p.id) AS support_count,
    EXISTS (SELECT 1 FROM post_supports s WHERE s.post_id = p.id AND s.user_id = $me) AS supported_by_me
  FROM posts p
  JOIN users u ON u.id = p.user_id
  LEFT JOIN users h ON h.id = p.helper_id
  WHERE p.is_hidden = 0 AND u.is_suspended = 0
    AND p.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = $me)
    AND p.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = $me)`;

function formatPost(row, meId) {
  return {
    id: row.id,
    type: row.type,
    category: row.category,
    title: row.title,
    body: row.body,
    lat: row.lat,
    lng: row.lng,
    status: row.status,
    photoUrl: photoUrl(row.photo),
    createdAt: row.created_at,
    author: { id: row.user_id, name: row.author_name, isNew: isNewAccount({ created_at: row.author_created_at }) },
    helper: row.helper_id ? { id: row.helper_id, name: row.helper_name } : null,
    supportCount: row.support_count,
    supportedByMe: Boolean(row.supported_by_me),
    isMine: row.user_id === meId,
  };
}

export function listPosts(db, meId, userId = 0) {
  return db
    .prepare(`${SELECT_POSTS} AND ($userId = 0 OR p.user_id = $userId) ORDER BY p.created_at DESC LIMIT 300`)
    .all({ me: meId, userId })
    .map((row) => formatPost(row, meId));
}

export default function postRoutes(router, db) {
  const getPost = (id, meId) => {
    const row = db.prepare(`${SELECT_POSTS} AND p.id = $id`).get({ me: meId, id });
    if (!row) throw new HttpError(404, "Post not found.");
    return formatPost(row, meId);
  };

  const getRow = (id) => {
    const row = db.prepare("SELECT * FROM posts WHERE id = ? AND is_hidden = 0").get(v.id(id));
    if (!row) throw new HttpError(404, "Post not found.");
    return row;
  };

  router.get("/api/posts", (req) => ({ posts: listPosts(db, req.user?.id ?? 0) }));

  router.get("/api/photos/:name", (req, res) => servePhoto(res, req.params.name));

  router.post("/api/posts", async (req, res) => {
    const user = requireUser(req);
    // Base64 makes the photo about 4/3 larger, plus room for the text fields
    const body = await readJson(req, { maxBytes: Math.ceil(MAX_PHOTO_BYTES * 4 / 3) + 20 * 1024 });

    const type = v.oneOf(body.type, "post type", ["need", "idea"]);
    const category = v.oneOf(body.category, "category", CATEGORY_KEYS);
    const title = v.text(body.title, "Title", { min: 5, max: 80 });
    const text = v.text(body.body, "Description", { min: 10, max: 500 });
    assertSafePublicText(`${title}\n${text}`, user);

    const today = db.prepare("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at > ?").get(user.id, Date.now() - DAY).n;
    if (today >= POSTS_PER_DAY) throw new HttpError(429, `You can publish up to ${POSTS_PER_DAY} posts per day.`);

    const { lat, lng } = jitter(v.coords(body.lat, body.lng, DEFAULT_LOC));
    const photo = body.photo ? savePhoto(body.photo) : null; // saved only after all other checks passed
    let lastInsertRowid;
    try {
      ({ lastInsertRowid } = db
        .prepare("INSERT INTO posts (user_id, type, category, title, body, lat, lng, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(user.id, type, category, title, text, lat, lng, photo, Date.now()));
    } catch (error) {
      deletePhoto(photo);
      throw error;
    }

    res.statusCode = 201;
    return { post: getPost(Number(lastInsertRowid), user.id) };
  });

  // "I can help" on a need (click again to withdraw)
  router.post("/api/posts/:id/help", (req) => {
    const user = requireUser(req);
    const post = getRow(req.params.id);
    if (post.type !== "need") throw new HttpError(400, "Only needs can be helped with.");
    if (post.user_id === user.id) throw new HttpError(400, "You can't help with your own post.");

    if (post.helper_id === user.id && post.status === "in_progress") {
      db.prepare("UPDATE posts SET helper_id = NULL, status = 'open' WHERE id = ?").run(post.id);
    } else if (post.status === "open") {
      db.prepare("UPDATE posts SET helper_id = ?, status = 'in_progress' WHERE id = ?").run(user.id, post.id);
    } else {
      throw new HttpError(409, "Someone is already helping with this.");
    }
    return { post: getPost(post.id, user.id) };
  });

  // Support an idea (toggle)
  router.post("/api/posts/:id/support", (req) => {
    const user = requireUser(req);
    const post = getRow(req.params.id);
    if (post.type !== "idea") throw new HttpError(400, "Only ideas can be supported.");

    const del = db.prepare("DELETE FROM post_supports WHERE post_id = ? AND user_id = ?").run(post.id, user.id);
    if (!del.changes) db.prepare("INSERT INTO post_supports (post_id, user_id) VALUES (?, ?)").run(post.id, user.id);
    return { post: getPost(post.id, user.id) };
  });

  // Owner: mark resolved / reopen
  router.patch("/api/posts/:id", async (req) => {
    const user = requireUser(req);
    const post = getRow(req.params.id);
    if (post.user_id !== user.id) throw new HttpError(403, "You can only edit your own posts.");
    const body = await readJson(req);
    const status = v.oneOf(body.status, "status", ["open", "resolved"]);

    if (status === "open") db.prepare("UPDATE posts SET status = 'open', helper_id = NULL WHERE id = ?").run(post.id);
    else db.prepare("UPDATE posts SET status = 'resolved' WHERE id = ?").run(post.id);
    return { post: getPost(post.id, user.id) };
  });

  router.delete("/api/posts/:id", (req) => {
    const user = requireUser(req);
    const post = getRow(req.params.id);
    if (post.user_id !== user.id) throw new HttpError(403, "You can only delete your own posts.");
    db.prepare("DELETE FROM posts WHERE id = ?").run(post.id);
    deletePhoto(post.photo);
    return { ok: true };
  });
}
