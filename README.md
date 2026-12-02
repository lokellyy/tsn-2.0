# Nexus

An all-in-one social app built around one question: **who is going where tonight?**

Nexus combines a live social map (where your friends are and which events are happening nearby) with personalized matchmaking, plus the social basics people expect: a feed, stories, reels, messaging, and calls.

## Features

- **Social map**: friends and tonight's events on a live map, with "going" counts (Leaflet + browser location)
- **Match**: a short questionnaire plus shared interests and values produce a 0 to 100 compatibility score; swipe through candidates
- **Events**: create events, RSVP, and see who is going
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

To run everything in Docker instead: `docker-compose up -d`.

`demo.html` is a single-file clickable preview of the design that opens without a backend.

## Project layout

```
backend/
  src/
    models/      Mongoose schemas (User, Post, Event, Match, ...)
    routes/      REST API (auth, posts, users, matches, events, messages, ...)
    socket/      real-time chat, presence, and calls
    middleware/  auth and uploads
  seed.js, seed-safe.js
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
- Privacy controls for location (ghost mode, friends-only, fuzzy location)
- "Plans" for tonight: invite friends to an event in one tap
- Tests and continuous integration
- Deploy (frontend on Vercel, API on Render or Railway, MongoDB Atlas)

## Status

Early prototype. The core features work locally with demo data.
