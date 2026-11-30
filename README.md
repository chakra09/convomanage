# ConvoManage

**Streamlining Online Conference Management with Efficiency and Ease**

A full stack (MERN) web application for running online conferences end to end: organizers create conferences and agendas, speakers manage and present their sessions, and attendees register, join live sessions with chat, Q&A and polls, give feedback and download verifiable certificates.

Built by **Nicolus Chaudhary** (Regd. No. 324106410069, B.Tech CS&SE, Andhra University College of Engineering) as the project for the Full Stack Web Development internship at Innovate Intern (03 Aug 2026 – 16 Oct 2026).

---

## Features

| Module | What it does |
| --- | --- |
| Authentication | Sign up, login with JWT (15-min access token + 7-day refresh cookie), optional email verification, password reset (30-min link), roles: Admin, Organizer, Speaker, Attendee |
| Conferences | Create drafts, publish, cancel (attendees emailed), archive; open / approval-required / invite-only registration; banner image; custom registration questions; co-organizers |
| Agenda | Sessions (talk, keynote, panel, workshop), speaker invitations by email, **no double-booking of speakers**, slide uploads (PDF/PPT, 20 MB), recording links, day-wise agenda in the viewer's time zone |
| Registration | Seat limits, **automatic waitlist and promotion**, organizer approval, bookmarks for a personal schedule, cancellation |
| Live sessions | Join from 15 minutes before start, embedded **Jitsi Meet** video (or any external meeting link), real-time **chat, upvoted Q&A, live polls** over Socket.IO, host moderation, attendance tracking |
| Notifications | Emails + in-app notifications for confirmations, approvals, changes, cancellations and announcements; **reminders 24 h and 15 min before** each session |
| Certificates | PDF certificates with a unique number and **QR code**, issued to attendees above the attendance threshold; public verification page |
| Reports | Organizer dashboard (registrations, attendance per session, ratings), CSV export of registrations and attendance, speaker stats |
| Administration | Search users, change roles, approve role requests, block/unblock, remove/restore conferences, platform statistics, audit log |

Security: bcrypt password hashing, JWT with token versioning (logout everywhere on password reset / block / role change), role-based access control on every route, input validation, login rate limit (5/min), Helmet security headers and CSP, CORS restricted to the client.

## Tech stack

- **Frontend:** React 18, Vite, React Router, Redux Toolkit, Axios, Tailwind CSS, Socket.IO client
- **Backend:** Node.js, Express, Mongoose, Socket.IO, JWT, bcryptjs, express-validator, Helmet, Multer, Nodemailer, node-cron, PDFKit, qrcode
- **Database:** MongoDB (local or MongoDB Atlas)
- **Testing:** Jest, Supertest

## Quick start (local)

You need **Node.js 18+** and **MongoDB** (install MongoDB Community Server locally, or create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas)).

```bash
# 1. Install everything
npm run install:all

# 2. Configure the server
cp server/.env.example server/.env      # on Windows: copy server\.env.example server\.env
#    then edit server/.env: set MONGO_URI (Atlas connection string or local),
#    and change the two JWT secrets to long random strings

# 3. Load demo data (optional, clears existing data)
npm run seed

# 4. Run API + web app together
npm run dev
```

Open **http://localhost:5173**. The API runs on http://localhost:5000.

### Demo accounts (after `npm run seed`)

All use the password **`Password123`**.

| Role | Email |
| --- | --- |
| Admin | admin@convomanage.local |
| Organizer | organizer@convomanage.local |
| Speaker | speaker@convomanage.local |
| Attendee | attendee@convomanage.local |

The seed creates "Web Dev Summit 2026" happening **today**, with one session live right now, so you can open the live room immediately (log in as the attendee, open the conference, click **Join now**). Log in as the speaker or organizer in another browser to moderate questions and launch polls.

### Emails

With `SMTP_HOST` empty, emails are **printed in the server console** (useful for verification and reset links during development). To send real email, fill in the SMTP settings, for example Gmail with an [App Password](https://support.google.com/accounts/answer/185833):

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-character-app-password
```

### Live video

Each session gets its own Jitsi room. The default `JITSI_DOMAIN=meet.jit.si` is fine for demos, but meet.jit.si limits **embedded** meetings (the live room shows an *Open video in a new tab* link for longer sessions). For real events either:

- set `JITSI_DOMAIN` to your own self-hosted Jitsi server, or a [JaaS](https://jaas.8x8.vc) deployment, or
- paste a Zoom / Google Meet / Teams link as the session's **External meeting link**: chat, Q&A, polls and attendance still work in ConvoManage.

## Running with Docker

```bash
docker compose up --build
docker compose exec app npm run seed     # first time only, optional
```

Open **http://localhost:5000** (the API serves the built React app).

## Deployment (Vercel + Render + MongoDB Atlas)

1. **Database:** create an Atlas cluster and copy its connection string.
2. **API on Render:** new Web Service from the `server` folder, start command `npm start`, and set the variables from `server/.env.example` (`NODE_ENV=production`, `MONGO_URI`, JWT secrets, `CLIENT_URL=https://your-app.vercel.app`, `SERVER_URL=https://your-api.onrender.com`).
3. **Client on Vercel:** import the `client` folder, set `VITE_API_URL=https://your-api.onrender.com`, and add a rewrite of all routes to `/index.html`.

Note: uploaded files are stored on the server's disk (`server/uploads`). On hosts with temporary disks, attach a persistent disk or move uploads to cloud storage.

## Tests

```bash
npm test
```

31 automated tests cover the agenda, registration, join-window and certificate rules, tokens, CSV export, input validation, authentication, role checks, security headers and the login rate limit.

## Project structure

```
convomanage/
├── client/                  React app (Vite)
│   └── src/
│       ├── api/             Axios client (auto token refresh) and Socket.IO client
│       ├── components/      Navbar, UI kit, cards, route guard, toasts
│       ├── pages/           Home, auth, conference, live room, dashboards
│       │   ├── organizer/   dashboard, conference form, agenda / registrations / report / settings
│       │   ├── speaker/     invitations, sessions, slides, feedback
│       │   └── admin/       users, role requests, moderation, audit log
│       └── store/           Redux Toolkit (auth, notifications, toasts)
└── server/                  Express API + Socket.IO
    ├── controllers/         auth, users, conferences, sessions, registrations, certificates, reports, admin
    ├── models/              Mongoose schemas (10 collections + counters + audit log)
    ├── middleware/          auth / RBAC, validation, uploads, errors
    ├── services/            email, notifications, reminders (cron), certificates (PDF + QR), waitlist
    ├── sockets/             live chat, Q&A and polls
    ├── routes/              REST API under /api/v1
    ├── scripts/seed.js      demo data
    └── tests/               Jest + Supertest
```

## Main API endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | /api/v1/auth/register, /auth/login, /auth/refresh, /auth/logout | Public |
| POST | /api/v1/auth/forgot-password, /auth/reset-password/:token | Public |
| GET | /api/v1/conferences, /conferences/:id | Public |
| POST / PATCH | /api/v1/conferences, /conferences/:id, /:id/publish, /:id/cancel | Organizer |
| POST | /api/v1/conferences/:id/sessions, /sessions/:id/speakers | Organizer |
| POST | /api/v1/sessions/:id/invitation, /sessions/:id/slides | Speaker |
| POST | /api/v1/conferences/:id/register | Logged in |
| PATCH | /api/v1/registrations/:id (approve / reject) | Organizer |
| GET | /api/v1/sessions/:id/join, /sessions/:id/room | Registered / host |
| POST | /api/v1/sessions/:id/feedback | Attendee |
| GET | /api/v1/reports/conferences/:id, .../attendance.csv | Organizer |
| GET | /api/v1/certificates/mine, /certificates/:no/pdf, /certificates/:no/verify | Owner / public |
| GET / PATCH | /api/v1/admin/users, /admin/conferences, /admin/stats, /admin/audit | Admin |

Socket.IO events: `session:join`, `chat:send`, `question:ask`, `question:upvote`, `question:moderate`, `poll:create`, `poll:vote`, `poll:close`, plus server pushes for `notification`, `presence` and every update.
