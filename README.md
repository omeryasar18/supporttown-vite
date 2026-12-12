# supportTown

Know your neighbors, strengthen your neighborhood. A location-based neighborhood solidarity network
where members post needs and ideas, help each other, message privately and organize events.

**Stack:** React 18 + Vite (frontend) · Node.js `http` server + SQLite via `node:sqlite` (backend, no extra packages)

## Getting started

Requires [Node.js](https://nodejs.org) **22.13 or later** (the built-in SQLite module is used).

```bash
npm install      # first time only
npm run dev      # starts API (port 3000) + website (http://localhost:5173)
```

On first start the database `server/data/supporttown.db` is created and filled with demo data.

### Email verification

New accounts must verify their email before they can log in. Verification messages are sent using [Resend](https://resend.com/).
Set these environment variables on the API server (never expose the API key in frontend code):

| Variable | Example |
|---|---|
| `RESEND_API_KEY` | `re_...` |
| `EMAIL_FROM` | `supportTown <hello@your-verified-domain.com>` |
| `APP_URL` | `https://your-site.example` |

Verify your sending domain in Resend before using a custom sender address. For local development, `APP_URL` can be `http://localhost:5173`.
Put these in a `.env` file in the project folder (it is git-ignored); the server reads it on start.
Unverified accounts cannot create sessions; their verification links expire after 24 hours. Demo accounts are pre-verified.

**Without Resend settings**, `npm run dev` skips email verification: a new account is verified and logged in right away,
so sign-up can be tried locally. `npm start` (production) always requires the email settings.

| Command | What it does |
|---|---|
| `npm run dev` | Development: API server + Vite dev server together |
| `npm run build` | Builds the website into `dist/` |
| `npm start` | Production: one server on http://localhost:3000 serving API + `dist/` |
| `npm run db:reset` | Deletes the database; it's recreated with demo data on next start |

### Demo accounts (password: `demo1234`)

| Email | Notes |
|---|---|
| fatima@demo.ba | Has 2 unread messages, one of them a **scam attempt** (to demo the warnings) |
| amar@demo.ba | Helping with a need, organizes the clean-up |
| lejla@demo.ba, emin@demo.ba, selma@demo.ba | Regular members |
| mark@demo.ba | **New member** who sent the scam message |
| admin@demo.ba | **Administrator**: opens the admin panel (`#/admin`) |

To make another account an administrator, set `ADMIN_EMAIL=you@example.com` in `.env` (the account must be verified) and restart the server.

Log in as two different users in two browsers (or a normal + private window) to test messaging.

## Features

- **Accounts:** sign up, log in, log out, profile page with bio, neighborhood, "member since", neighbors helped
- **Needs & ideas:** members publish needs ("I need help") or ideas; filter, search, sort by distance
- **Languages:** English, Türkçe and Bosanski (🌐 in the navbar); the choice is remembered, dates follow the language. Texts live in `src/i18n`
- **Photos:** a post can have one photo (JPEG/PNG/WebP, resized in the browser, max 1.5 MB); files are kept in `server/data/photos`
- **Helping:** "I can help" → status *in progress* → owner marks *resolved*; ideas can be supported 👍
- **Admin panel** (`#/admin`): review reports, hide/unhide posts and events, suspend/unsuspend members
- **Private messages:** conversation list, unread badge, read receipts ("Seen"), auto-refresh
- **Events:** create, join/leave, live weather forecast, share, add to calendar (.ics)
- **Map:** needs, ideas and events on an OpenStreetMap map around your location

## Hero images

The landing page has a scroll-driven parallax hero (pure CSS + a small React hook, no extra packages).
Placeholder illustrations live in `public/images/`. To use your own photos, put them in `public/images/`
and change the paths in `src/data/heroImages.js`.

## Anti-fraud & safety measures

| Measure | Where |
|---|---|
| Posts/events asking for deposits, payments, payment apps, IBAN or card numbers are **rejected** | `server/safety.js` |
| Messages asking for passwords/PINs/SMS codes are **blocked** | `server/safety.js` |
| Other suspicious messages (money, links, "let's move to WhatsApp") are **flagged** and the recipient sees a warning | `server/safety.js`, `MessagesPage.jsx` |
| **New member** badge for accounts younger than 7 days; they can't post links and can start max 3 new conversations/day | `server/safety.js`, `routes/messages.js` |
| **Reports:** content reported by 3 members is hidden; an account reported by 5 members is suspended and logged out | `routes/reports.js` |
| Reporting a scam message/member **auto-blocks** them; manual block/unblock | `routes/reports.js`, `routes/users.js` |
| **Rate limits:** login (5 failures / 15 min), sign-up (5 / hour / IP), verification email (5 / hour / email + IP), posts (5 / day), events (3 / day), messages (20 / min) | `lib/rateLimit.js`, routes |
| **Honeypot** field on sign-up stops simple bots | `AuthModal.jsx`, `routes/auth.js` |
| **Location privacy:** stored positions are randomly shifted by up to ~150 m | `server/safety.js` |

## Security

- Passwords hashed with **scrypt** + random salt (`node:crypto`), compared in constant time
- Sessions: random 256-bit token in an **HttpOnly, SameSite=Lax** cookie; only its SHA-256 hash is stored
- **CSRF:** every non-GET request must carry the `X-Requested-With: supportTown` header
- **SQL injection:** all queries use prepared statements with parameters
- **XSS:** React escapes output; map popups are escaped manually
- Input validation and length limits on every field; 20 KB request body limit
- Security headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, CSP in production)

## Database schema

```
users              id, name, email (unique), email_verified, password_hash, neighborhood, bio, is_suspended, created_at
sessions           token_hash, user_id → users, expires_at
email_verifications user_id → users, token_hash, expires_at, used_at
posts              id, user_id → users, type (need|idea), category, title, body, lat, lng,
                   status (open|in_progress|resolved), helper_id → users, is_hidden, created_at
post_supports      post_id → posts, user_id → users
events             id, user_id → users, title, place, description, starts_at, lat, lng, is_hidden, created_at
event_participants event_id → events, user_id → users
messages           id, sender_id → users, recipient_id → users, body, flags, read_at, created_at
reports            id, reporter_id → users, target_type, target_id, reason, details, created_at
blocks             blocker_id → users, blocked_id → users, created_at
```

## API

| Method | Endpoint | Auth |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | – |
| POST | `/api/auth/resend-verification`, `/api/auth/verify` | – |
| GET | `/api/auth/me` | – |
| GET | `/api/posts` | – |
| POST | `/api/posts` | ✓ |
| POST | `/api/posts/:id/help`, `/api/posts/:id/support` | ✓ |
| PATCH / DELETE | `/api/posts/:id` | owner |
| GET / POST | `/api/events` | POST ✓ |
| POST | `/api/events/:id/join` | ✓ |
| GET | `/api/messages`, `/api/messages/unread`, `/api/messages/:userId` | ✓ |
| POST | `/api/messages/:userId` | ✓ |
| GET | `/api/users/:id` | – |
| PATCH | `/api/users/me` | ✓ |
| POST | `/api/users/:id/block` | ✓ |
| POST | `/api/reports` | ✓ |
| GET | `/api/stats` | – |

## External APIs

Geolocation API · Nominatim (reverse geocoding) · Leaflet + OpenStreetMap · Open-Meteo (weather) ·
Web Share / Clipboard API · Blob API (.ics) · Intl API

## Project structure

```
dev.js                  Starts API + Vite together
server/
  index.js              HTTP server, routing, static files
  db.js                 Schema + demo data
  auth.js               Password hashing, sessions
  safety.js             Anti-fraud rules
  lib/                  http helpers, validation, rate limiter
  routes/               auth, posts, events, messages, users, reports
src/
  App.jsx               Pages, state, actions
  api.js                fetch wrapper
  context/              AuthContext, ToastContext
  hooks/                useHashRoute, useNeighborhood, useWeather, useCountUp
  components/           UI (PostsSection, MessagesPage, ProfilePage, AuthModal, …)
```
