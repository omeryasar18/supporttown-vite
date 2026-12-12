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
  role          TEXT    NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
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
  photo      TEXT,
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
  resolved_at INTEGER,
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
  // Databases created before the admin panel: add the new columns
  addColumnIfMissing(db, "users", "role", "TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin'))");
  addColumnIfMissing(db, "reports", "resolved_at", "INTEGER");
  addColumnIfMissing(db, "posts", "photo", "TEXT");
  if (db.prepare("SELECT COUNT(*) AS n FROM users").get().n === 0) seed(db);
  promoteAdmin(db, process.env.ADMIN_EMAIL);
  return db;
}

function addColumnIfMissing(db, table, column, definition) {
  const exists = db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
  if (!exists) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

// ADMIN_EMAIL in .env makes that (verified) account an administrator
function promoteAdmin(db, email) {
  if (!email?.trim()) return;
  db.prepare("UPDATE users SET role = 'admin' WHERE email = ? AND email_verified = 1").run(email.trim());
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
      ["Admin", "admin@demo.ba", "Ilidža", "Keeps supportTown safe and friendly.", 500], // administrator (see below)
    ];
    const ids = users.map(([name, email, hood, bio, daysAgo]) =>
      Number(addUser.run(name, email, demoHash, hood, bio, now - daysAgo * DAY).lastInsertRowid)
    );
    const [fatima, amar, lejla, emin, selma, mark, admin] = ids;
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(admin);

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
      // More needs
      [amar, "need", "items", "Borrow a ladder for one afternoon", "I need to clean the gutters before the rain starts. A 3 m ladder would be perfect, I'll bring it back the same day.", at(0.0017, 0.0036), "open", null, 6],
      [selma, "need", "tutoring", "English conversation practice for my daughter", "She is 12 and shy about speaking English. Half an hour of friendly conversation once a week would help a lot.", at(0.0035, 0.0018), "open", null, 14],
      [fatima, "need", "other", "Carrying firewood up to the second floor", "The winter firewood was delivered to the yard. I can't carry the bags upstairs myself.", at(0.0012, -0.0004), "in_progress", emin, 30],
      [lejla, "need", "community", "Volunteers for the book swap stand", "We need two more people to help set up tables and sort books on Book swap day. Even one hour helps.", at(0.0004, -0.0046), "open", null, 9],
      [emin, "need", "groceries", "Bread and milk while I'm sick", "I have the flu and don't want to go out with the kids. Just bread, milk and some fruit from the shop on the corner.", at(-0.0021, 0.0015), "open", null, 2],
      [selma, "need", "environment", "Soil and pots for our balcony garden", "The kids want to grow tomatoes and herbs. If anyone has spare pots or a bag of soil, we'd love them.", at(0.0031, 0.0027), "open", null, 40],
      [amar, "need", "tutoring", "Proofreading my thesis abstract", "One page in English about bridge engineering. Looking for someone to check grammar and clarity.", at(-0.0042, 0.0045), "resolved", lejla, 150],
      // More ideas
      [emin, "idea", "environment", "Fruit trees along the school path", "Plum and apple trees on the green strip by the school: shade in summer and fruit for everyone in autumn.", at(-0.0028, 0.0011), "open", null, 22],
      [fatima, "idea", "community", "Sunday coffee mornings for older neighbors", "Many of us live alone. A coffee and a chat every Sunday at the community center would brighten the week.", at(0.0009, -0.0015), "open", null, 50],
      [amar, "idea", "other", "Weekend car-pool to the big market", "I drive to the Saturday market anyway. Neighbors without a car could ride along and share the trip.", at(-0.0038, 0.0041), "open", null, 16],
      [lejla, "idea", "tutoring", "Free homework club at the community center", "Two afternoons a week, older students and retired teachers help kids with homework. Fatima already offered to join!", at(0.0006, -0.0043), "open", null, 36],
      [selma, "idea", "items", "Kids' clothes swap before winter", "Children outgrow jackets and boots so fast. Let's swap what no longer fits instead of buying new.", at(0.0026, 0.0033), "open", null, 5],
    ];
    const postIds = posts.map(([uid, type, cat, title, body, [lat, lng], status, helper, hoursAgo]) =>
      Number(addPost.run(uid, type, cat, title, body, lat, lng, status, helper, now - hoursAgo * HOUR).lastInsertRowid)
    );

    const addSupport = db.prepare("INSERT INTO post_supports (post_id, user_id) VALUES (?, ?)");
    [
      [5, [fatima, lejla, emin]],
      [6, [fatima, selma]],
      [7, [amar, emin, lejla, fatima]],
      [15, [selma, lejla, amar]],
      [16, [lejla, selma, emin, amar]],
      [17, [fatima, emin]],
      [18, [fatima, emin, selma, amar]],
      [19, [lejla, fatima, emin]],
    ].forEach(([i, supporters]) =>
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
    const messageIds = messages.map(([from, to, body, hoursAgo]) =>
      Number(addMessage.run(from, to, body, scanText(body).join(","), null, now - hoursAgo * HOUR).lastInsertRowid)
    );

    // An open report so the admin panel has something to review
    db.prepare(
      "INSERT INTO reports (reporter_id, target_type, target_id, reason, details, created_at) VALUES (?, 'message', ?, 'scam', ?, ?)"
    ).run(fatima, messageIds[2], "Asked for a deposit before delivering groceries.", now - HOUR / 2);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
