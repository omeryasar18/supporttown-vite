// SQLite database (built into Node.js, no install needed)
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "./auth.js";
import { scanText } from "./safety.js";
import { DAY, DEFAULT_LOC } from "./constants.js";

const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");
export const DB_FILE = path.join(DATA_DIR, "supporttown.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  password_hash TEXT    NOT NULL,
  neighborhood  TEXT    NOT NULL DEFAULT '',
  bio           TEXT    NOT NULL DEFAULT '',
  is_suspended  INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT    PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS email_verifications (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT    NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);

CREATE TABLE IF NOT EXISTS posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT    NOT NULL CHECK (type IN ('need', 'idea')),
  category   TEXT    NOT NULL,
  title      TEXT    NOT NULL,
  body       TEXT    NOT NULL,
  lat        REAL    NOT NULL,
  lng        REAL    NOT NULL,
  status     TEXT    NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  helper_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_hidden  INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS post_supports (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT    NOT NULL,
  place       TEXT    NOT NULL,
  description TEXT    NOT NULL DEFAULT '',
  starts_at   INTEGER NOT NULL,
  lat         REAL    NOT NULL,
  lng         REAL    NOT NULL,
  is_hidden   INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS event_participants (
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body         TEXT    NOT NULL,
  flags        TEXT    NOT NULL DEFAULT '',
  read_at      INTEGER,
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_pair ON messages (sender_id, recipient_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages (recipient_id, read_at);

CREATE TABLE IF NOT EXISTS reports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT    NOT NULL CHECK (target_type IN ('post', 'event', 'user', 'message')),
  target_id   INTEGER NOT NULL,
  reason      TEXT    NOT NULL,
  details     TEXT    NOT NULL DEFAULT '',
  created_at  INTEGER NOT NULL,
  UNIQUE (reporter_id, target_type, target_id)
);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);
`;

export function openDb(file = DB_FILE) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  const usersTableExists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'").get();
  const hadEmailVerified = usersTableExists && db.prepare("PRAGMA table_info(users)").all().some((column) => column.name === "email_verified");
  db.exec(SCHEMA);
  if (usersTableExists && !hadEmailVerified) {
    db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1");
  }
  if (db.prepare("SELECT COUNT(*) AS n FROM users").get().n === 0) seed(db);
  return db;
}

// Demo data around Ilidža. Every demo account's password: demo1234
function seed(db) {
  const now = Date.now();
  const HOUR = 60 * 60 * 1000;
  const at = (dLat, dLng) => [DEFAULT_LOC.lat + dLat, DEFAULT_LOC.lng + dLng];
  const demoHash = hashPassword("demo1234");

  db.exec("BEGIN");
  try {
    const addUser = db.prepare(
      "INSERT INTO users (name, email, password_hash, neighborhood, bio, email_verified, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)"
    );
    const users = [
      ["Fatima Hodžić", "fatima@demo.ba", "Ilidža", "Retired teacher. Happy to share recipes and stories.", 400],
      ["Amar Kovačević", "amar@demo.ba", "Ilidža", "Engineering student, I have a car and free weekends.", 200],
      ["Lejla Begić", "lejla@demo.ba", "Stup", "Nurse. I organize the monthly book swap.", 90],
      ["Emin Mehić", "emin@demo.ba", "Ilidža", "Father of two, always up for a park clean-up.", 30],
      ["Selma Hadžić", "selma@demo.ba", "Otes", "We just moved here with our two kids!", 120],
      ["Mark Johnson", "mark@demo.ba", "", "", 1], // new account used for the scam-warning demo
    ];
    const ids = users.map(([name, email, hood, bio, daysAgo]) =>
      Number(addUser.run(name, email, demoHash, hood, bio, now - daysAgo * DAY).lastInsertRowid)
    );
    const [fatima, amar, lejla, emin, selma, mark] = ids;

    const addPost = db.prepare(
      "INSERT INTO posts (user_id, type, category, title, body, lat, lng, status, helper_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const posts = [
      [fatima, "need", "groceries", "Weekly grocery shopping", "My knees hurt and I can't get to the market. The list is ready, I'd be very grateful if someone could bring it.", at(0.0011, -0.0008), "open", null, 3],
      [emin, "need", "tutoring", "Math tutoring for my son", "My son is in 8th grade and preparing for exams. Looking for someone who can help for an hour a week.", at(-0.0024, 0.0019), "open", null, 20],
      [selma, "need", "items", "Child's bed and wardrobe", "We just moved in. If anyone has an unused child's bed or wardrobe, we'd really appreciate it.", at(0.0039, 0.0024), "in_progress", amar, 48],
      [fatima, "need", "other", "Help setting up video calls", "I'd like to video-call my grandchildren. I need someone to set up the app on my tablet.", at(0.0008, -0.0012), "resolved", lejla, 120],
      [lejla, "need", "groceries", "Pick up medicine for my grandmother", "Her prescription is ready at the pharmacy near the tram stop, but I'm on a night shift.", at(-0.0015, -0.0026), "resolved", amar, 72],
      [amar, "idea", "environment", "Monthly riverside clean-up along the Bosna", "Let's meet on the first Saturday of every month and clean the riverbank together. I can bring bags and gloves.", at(-0.0045, 0.0049), "open", null, 30],
      [lejla, "idea", "community", "Free book corner at the bus stop", "A small weatherproof shelf where anyone can leave or take a book. I can build it if a few people help.", at(0.0003, -0.0049), "open", null, 60],
      [selma, "idea", "community", "Neighborhood tool library", "Why should every flat own a drill? Let's share tools: one list, one shelf, borrowed for free.", at(0.0028, 0.0031), "open", null, 10],
    ];
    const postIds = posts.map(([uid, type, cat, title, body, [lat, lng], status, helper, hoursAgo]) =>
      Number(addPost.run(uid, type, cat, title, body, lat, lng, status, helper, now - hoursAgo * HOUR).lastInsertRowid)
    );

    const addSupport = db.prepare("INSERT INTO post_supports (post_id, user_id) VALUES (?, ?)");
    [[5, [fatima, lejla, emin]], [6, [fatima, selma]], [7, [amar, emin, lejla, fatima]]].forEach(([i, supporters]) =>
      supporters.forEach((uid) => addSupport.run(postIds[i], uid))
    );

    const addEvent = db.prepare(
      "INSERT INTO events (user_id, title, place, description, starts_at, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const addParticipant = db.prepare("INSERT INTO event_participants (event_id, user_id) VALUES (?, ?)");
    const inDays = (d, hour) => {
      const date = new Date();
      date.setDate(date.getDate() + d);
      date.setHours(hour, 0, 0, 0);
      return date.getTime();
    };
    const events = [
      [amar, "Riverside clean-up", "Vrelo Bosne, main entrance", "Gloves and bin bags are on us. Just show up!", inDays(3, 10), at(-0.0045, 0.0049), [amar, fatima, emin, lejla]],
      [selma, "Tree planting in the park", "Ilidža park", "We're planting 20 saplings. Bring a shovel if you have one.", inDays(5, 11), at(0.0048, -0.0036), [selma, emin]],
      [lejla, "Book swap day", "In front of the community center", "Bring the books you've read, take new ones home.", inDays(8, 18), at(0.0003, -0.0049), [lejla, fatima, selma, amar]],
    ];
    events.forEach(([uid, title, place, desc, startsAt, [lat, lng], people]) => {
      const eventId = Number(addEvent.run(uid, title, place, desc, startsAt, lat, lng, now).lastInsertRowid);
      people.forEach((p) => addParticipant.run(eventId, p));
    });

    const addMessage = db.prepare(
      "INSERT INTO messages (sender_id, recipient_id, body, flags, read_at, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    );
    const messages = [
      [amar, fatima, "Hi Mrs. Fatima, I saw your grocery post. I can go on Saturday morning, does that work for you?", 5],
      [fatima, amar, "That would be wonderful, thank you Amar! I'll leave the list with the neighbor downstairs.", 4],
      [mark, fatima, "Hello, I can deliver your groceries today. Please send a 20 KM deposit to my Revolut first so I can buy them: revolut.me/markj", 1],
    ];
    messages.forEach(([from, to, body, hoursAgo]) =>
      addMessage.run(from, to, body, scanText(body).join(","), null, now - hoursAgo * HOUR)
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
