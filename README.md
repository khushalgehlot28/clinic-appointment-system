# Clinic Appointment System

A full-stack clinic appointment booking app built with **only the Node.js standard library** - no Express, no npm dependencies. It includes a REST API, scrypt-hashed password auth with signed token sessions, role-based access (admin / doctor / patient), double-booking conflict detection, and a responsive vanilla-JS frontend.

## Problem statement
Small clinics often manage appointments by phone and paper, causing double-bookings and no visibility for patients or doctors. This system lets patients book a doctor's slot online, prevents two patients taking the same slot, and scopes what each role can see and do.

## Key features
- Register / login with scrypt-hashed passwords (`node:crypto`, per-user salt, timing-safe compare)
- HMAC-signed, expiring bearer tokens (8h); role-based authorization
- Book appointments with double-booking conflict detection (HTTP 409); cancelling frees the slot
- Patients see/book only their own appointments; doctors see theirs; admin sees all
- Input validation with proper HTTP status codes (400/401/403/404/409/201)
- Responsive frontend (mobile/tablet/desktop) that calls the real API: login, register, book, list, cancel
- JSON-file database seeded from fictional sample data; atomic writes; runtime `data/db.json` is gitignored

## Tech stack
Node.js 18+ standard library only (`http`, `crypto`, `fs`). Vanilla HTML/CSS/JS frontend. Zero dependencies - `npm install` is not required.

## Installation & setup / run
```bash
cd clinic-appointment-system
npm run seed     # optional: (re)create data/db.json from fictional sample data
npm start        # http://localhost:3000  (PORT env var to change)
npm test         # node --test tests/
```
Then open http://localhost:3000 - this running app is the demo/screenshot substitute (no fake screenshots).

**Demo-only accounts** (fictional, seeded from `data/sample.json`; never use in production):
| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.clinic | admin12345 |
| Doctor | doctor@demo.clinic | doctor12345 |
| Patient | patient@demo.clinic | patient12345 |

Set `AUTH_SECRET` in the environment for any real deployment (a clearly-labelled demo fallback is used otherwise).

## API documentation
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | - | Health check |
| GET | `/api/doctors` | - | List doctors |
| POST | `/api/auth/register` | - | `{name,email,password,role?}` role: patient/doctor only -> 201 `{user,token}` |
| POST | `/api/auth/login` | - | `{email,password}` -> `{user,token}`; 401 on bad credentials |
| GET | `/api/appointments` | Bearer | Appointments visible to the caller (by role) |
| POST | `/api/appointments` | Bearer | `{doctorId,date,time,reason?}` -> 201; 409 on slot conflict; 404 unknown doctor; 400 invalid input |
| POST | `/api/appointments/:id/cancel` | Bearer | Cancel own/admin appointment; 409 if already cancelled |

## Database schema (JSON file, `data/db.json`)
```json
{ "users": [{"id","name","email","role: admin|doctor|patient","specialty","passwordHash: scrypt:salt:hash"}],
  "appointments": [{"id","patientId","doctorId","date: YYYY-MM-DD","time: HH:MM","reason","status: booked|cancelled","createdAt"}] }
```

## Folder structure
```
src/auth.js        scrypt hashing, signed tokens, role checks
src/validation.js  input validation
src/store.js       JSON-file DB layer + seeding + conflict detection
src/app.js         HTTP routing / handlers (createApp, testable)
src/server.js      entry point
src/seed.js        re-seed script
public/            index.html, styles.css, app.js (responsive frontend)
data/sample.json   fictional demo seed data (db.json is generated + gitignored)
tests/             node:test suites (auth, booking, API integration)
```

## Future improvements
- Real database (PostgreSQL/SQLite), doctor availability calendars and slot generation, email/SMS reminders, refresh tokens, rate limiting, HTTPS deployment.

## License
MIT - see [LICENSE](LICENSE). Copyright (c) 2026 Khushal Gehlot.
