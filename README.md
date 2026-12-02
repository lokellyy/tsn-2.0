# Nexus

An all-in-one social app built around one question: **who is going where tonight?**

Nexus combines a live social map (where your friends are and which events are happening nearby) with personalized matchmaking, plus the social basics people expect: a feed, stories, reels, messaging, and calls.

## Features

- **Social map**: friends and tonight's events on a live map, with "going" counts (Leaflet + browser location)
- **Location privacy**: sharing is off by default. Choose who sees you (off, friends, everyone) and how precisely (exact, or rounded to about 500 m). The server enforces this, never sends your exact spot when you pick approximate, and drops shared locations 4 hours after your last update.
- **Tonight**: tap an event on the map, say "I'm going", and invite friends in one step. Event cards show which of your friends are going, and Match shows "you're both going to X"
- **Match**: a short questionnaire plus shared interests and values produce a 0 to 100 compatibility score; swipe through candidates
- **Events**: create events (tap the map to place them), RSVP, accept invites from friends. Everyone sees how many people are going; you only see the names of your own friends
- **Feed**: posts, hashtags, likes, comments, and suggested people to follow
- **Stories and reels**
- **Messaging**: real-time chat, plus voice and video calls (Socket.io)
- **Profiles**: friend requests, editing, settings, notifications, search

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React 18, Vite, Redux Toolkit, Tailwind CSS, React Router, React Leaflet, Framer Motion |
| Backend | Node.js, Express, Socket.io, Mongoose, JWT auth, Multer + Sharp for uploads |
| Data | MongoDB, Redis |
| Dev | Docker Compose |

## Run it locally

You need Node 18+ and Docker.

```bash
# 1. Start MongoDB and Redis
docker-compose up -d mongo redis

# 2. Backend settings
cp backend/.env.example backend/.env     # then set your own JWT secrets

# 3. Install everything
npm install
npm run install:all

# 4. Add demo users, posts, and events
node backend/seed.js         # fresh start (wipes the database)
node backend/seed-safe.js    # or: add demo data and keep your own account

# 5. Run frontend and backend together
npm run dev
```

Frontend: http://localhost:3000 · API: http://localhost:5000

Demo login: `demo` / `password123`.

Demo users' map locations expire after 4 hours, like real ones. Run `node backend/seed-safe.js` again to bring them back.

To run everything in Docker instead: `docker-compose up -d`.

`demo.html` is a single-file clickable preview of the design that opens without a backend.

### If a port is already taken

On macOS, AirPlay Receiver often uses port 5000. Run the API on another port and point the frontend at it:

```bash
PORT=5001 npm run dev:backend
API_URL=http://localhost:5001 npm run dev:frontend
```

Docker ports can be moved the same way, for example `MONGO_PORT=27018 docker-compose up -d mongo`. If you do that, change the port in `MONGO_URI` in `backend/.env` to match.

## Tests

```bash
npm test                 # backend, then frontend
npm run test:backend     # API tests (Vitest + Supertest + in-memory MongoDB)
npm run test:frontend    # UI tests (Vitest + Testing Library)
```

What is covered: sign up, log in and token refresh; match scoring and swiping; tonight's events, RSVPs, invites and who can see attendees; nearby users and location privacy; and smoke tests for the Map, Match and Events pages.

The backend tests start their own in-memory MongoDB, so Docker does not need to be running. The first run downloads a MongoDB binary (about 100 MB).

## Project layout

```
backend/
  src/
    app.js       Express app, routes, and Socket.io (no database connection)
    server.js    connects to MongoDB and starts the app
    models/      Mongoose schemas (User, Post, Event, Match, ...)
    routes/      REST API (auth, posts, users, matches, events, messages, ...)
    services/    logic with no Express or database code (match scoring)
    socket/      real-time chat, presence, and calls
    middleware/  auth and uploads
  seed.js, seed-safe.js
  tests/       API tests
frontend/
  src/
    pages/       Home, Map, Match, Events, Messaging, Profile, ...
    components/  Feed, Stories, Messaging, Layout, ...
    store/       Redux slices
    services/    API and socket clients
docker-compose.yml
```

## Roadmap

- Smarter matching that learns from who you actually meet, not just questionnaire answers
- Continuous integration
- Deploy (frontend on Vercel, API on Render or Railway, MongoDB Atlas)

## Status

Early prototype. The core features work locally with demo data.
