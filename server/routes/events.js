import { HttpError, readJson } from "../lib/http.js";
import * as v from "../lib/validate.js";
import { requireUser } from "../auth.js";
import { assertSafePublicText, jitter } from "../safety.js";
import { DAY, DEFAULT_LOC } from "../constants.js";

const EVENTS_PER_DAY = 3;

const SELECT_EVENTS = `
  SELECT e.*, u.name AS organizer_name,
    (SELECT COUNT(*) FROM event_participants ep WHERE ep.event_id = e.id) AS participants,
    EXISTS (SELECT 1 FROM event_participants ep WHERE ep.event_id = e.id AND ep.user_id = $me) AS joined_by_me
  FROM events e
  JOIN users u ON u.id = e.user_id
  WHERE e.is_hidden = 0 AND u.is_suspended = 0`;

const formatEvent = (row, meId) => ({
  id: row.id,
  title: row.title,
  place: row.place,
  description: row.description,
  startsAt: new Date(row.starts_at).toISOString(),
  lat: row.lat,
  lng: row.lng,
  participants: row.participants,
  joinedByMe: Boolean(row.joined_by_me),
  isMine: row.user_id === meId,
  organizer: { id: row.user_id, name: row.organizer_name },
});

export default function eventRoutes(router, db) {
  const getEvent = (id, meId) => {
    const row = db.prepare(`${SELECT_EVENTS} AND e.id = $id`).get({ me: meId, id });
    if (!row) throw new HttpError(404, "Event not found.");
    return formatEvent(row, meId);
  };

  router.get("/api/events", (req) => {
    const meId = req.user?.id ?? 0;
    const rows = db
      .prepare(`${SELECT_EVENTS} AND e.starts_at > $since ORDER BY e.starts_at LIMIT 100`)
      .all({ me: meId, since: Date.now() - 3 * 60 * 60 * 1000 });
    return { events: rows.map((row) => formatEvent(row, meId)) };
  });

  router.post("/api/events", async (req, res) => {
    const user = requireUser(req);
    const body = await readJson(req);

    const title = v.text(body.title, "Event name", { min: 3, max: 80 });
    const place = v.text(body.place, "Location", { min: 3, max: 80 });
    const description = v.text(body.description, "Description", { max: 500 });
    const startsAt = Date.parse(body.startsAt);
    if (!Number.isFinite(startsAt) || startsAt <= Date.now()) throw new HttpError(400, "Please choose a future date.");
    if (startsAt > Date.now() + 365 * DAY) throw new HttpError(400, "Events can be planned up to one year ahead.");
    assertSafePublicText(`${title}\n${place}\n${description}`, user);

    const today = db.prepare("SELECT COUNT(*) AS n FROM events WHERE user_id = ? AND created_at > ?").get(user.id, Date.now() - DAY).n;
    if (today >= EVENTS_PER_DAY) throw new HttpError(429, `You can create up to ${EVENTS_PER_DAY} events per day.`);

    const { lat, lng } = jitter(v.coords(body.lat, body.lng, DEFAULT_LOC));
    const { lastInsertRowid } = db
      .prepare("INSERT INTO events (user_id, title, place, description, starts_at, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(user.id, title, place, description, startsAt, lat, lng, Date.now());
    const id = Number(lastInsertRowid);
    db.prepare("INSERT INTO event_participants (event_id, user_id) VALUES (?, ?)").run(id, user.id);

    res.statusCode = 201;
    return { event: getEvent(id, user.id) };
  });

  // Join / leave (toggle)
  router.post("/api/events/:id/join", (req) => {
    const user = requireUser(req);
    const id = v.id(req.params.id);
    const event = getEvent(id, user.id);
    if (Date.parse(event.startsAt) < Date.now()) throw new HttpError(409, "This event has already started.");

    const del = db.prepare("DELETE FROM event_participants WHERE event_id = ? AND user_id = ?").run(id, user.id);
    if (!del.changes) db.prepare("INSERT INTO event_participants (event_id, user_id) VALUES (?, ?)").run(id, user.id);
    return { event: getEvent(id, user.id) };
  });
}
