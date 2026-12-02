# CLAUDE.md: TSN 2.0 (social map + matchmaking app)

Hand-off notes for Claude Code. Read this first.

## What this is
A full-stack social app: React/Vite/Redux/Tailwind frontend, Node/Express/Socket.io/Mongoose backend, MongoDB + Redis via Docker Compose. About 8,500 lines. The owner is Liam, a Notre Dame finance + CS student who is building this as a startup. His pitch: **personalized matchmaking + a social map of what's happening and who's going where each night.** Everything else (feed, reels, stories) supports that core. This repo is part of his public GitHub portfolio.

This repo was made from the newest of three local copies (`~/social-app 3`, April 2026). Older copies were not imported.

## Run
See README.md. `docker-compose up -d mongo redis`, copy `backend/.env.example` to `backend/.env`, `npm run install:all`, `node backend/seed-safe.js`, `npm run dev`.

## Current state / known issues
- No tests at all. No CI.
- `docker-compose.yml` hardcodes placeholder JWT secrets and a Mongo root password of `password`. Fine for local dev, but move them to env vars with defaults and say so in the README.
- Matching (`backend/src/routes/matches.js`) is a fixed weighted score: questionnaire answers + shared interests (30 pts) + shared values. No learning, no location or "tonight" signal.
- Map (`frontend/src/pages/Map.jsx`) uses browser geolocation and `/users/nearby` + `/events/tonight`. Check how location is stored and who can see it. There is no privacy control yet; this is the most important gap for a real launch.
- Leaflet marker icons load from unpkg.
- The feature list is very broad. Prefer polishing Map + Match + Events over adding new surfaces.

## Build plan (in order)
1. Get it running cleanly from a fresh clone. Fix anything broken. Add `npm test` scripts.
2. Tests: backend with Jest/Vitest + supertest + mongodb-memory-server (auth, matches scoring, events tonight, nearby users). Frontend smoke tests with Vitest + Testing Library for Map and Match.
3. Location privacy: per-user setting (everyone / friends / off / fuzzy to ~500m), enforced on the server in `/users/nearby`. Location expires after a few hours.
4. "Tonight" loop: from the map, see an event, tap "I'm going", invite friends, and show friends going on the event card and in Match context ("you're both going to X").
5. Matching v2: add signals for shared events, mutual friends, and distance; keep the score explainable (show why two people matched). Unit-test the scoring function.
6. Move docker-compose secrets to env vars; add `.env.example` at the root if needed.
7. GitHub Actions CI: install, lint, test, build.
8. Deployment notes (Vercel + Render/Railway + Atlas) in README.

## Rules
- Never commit `.env`, real secrets, user uploads, or `node_modules`.
- Keep the existing UI style.
- Update README.md as features change. Plain, simple language. No em dashes.
