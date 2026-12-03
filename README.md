# TSN 2.0

An all-in-one social app built around one question: **who is going where tonight?**

TSN 2.0 combines a live social map (where your friends are and which events are happening nearby) with personalized matchmaking, plus the social basics people expect: a feed, stories, reels, messaging, and calls.


https://github.com/user-attachments/assets/3547bc7f-0706-4f57-b6e4-6e964d8ebd1f


[![Watch the TSN 2.0 trailer (48 seconds)](docs/media/tsn-trailer-poster.jpg)](docs/media/tsn-trailer.mp4)

*Click to watch the 48 second trailer.*

| Tonight on the map | Match, with the reasons shown |
|---|---|
| ![Map showing tonight's events, how many people are going, and which friends are going](docs/images/map-tonight.jpg) | ![Match cards showing a compatibility score, shared events and shared answers](docs/images/match.jpg) |

*Screenshots from a local run with the seeded demo data (`node backend/seed-safe.js`, log in as `demo`).*

## Features

- **Social map**: friends and tonight's events on a live map, with "going" counts (Leaflet + browser location)
- **Location privacy**: sharing is off by default. Choose who sees you (off, friends, everyone) and how precisely (exact, or rounded to about 500 m). The server enforces this, never sends your exact spot when you pick approximate, and drops shared locations 4 hours after your last update.
- **Tonight**: tap an event on the map, say "I'm going", and invite friends in one step. Event cards show which of your friends are going, and Match shows "you're both going to X"
- **Match**: a 0 to 100 score built from six signals, each shown on the card so you can see why two people matched. Tap the score for the full breakdown
- **Events**: create events (tap the map to place them), RSVP, accept invites from friends. Everyone sees how many people are going; you only see the names of your own friends
- **Feed**: posts, hashtags, likes, comments, and suggested people to follow
- **Stories and reels**
- **Messaging**: real-time chat, plus voice and video calls (Socket.io)
- **Profiles**: friend requests, editing, settings, notifications, search

## How matching works

| Signal | Points | How it scores |
|---|---|---|
| Questionnaire | 40 | share of the 12 answers that are the same |
| Interests | 20 | 4 per shared interest, up to 5 |
| Values | 10 | 5 per shared value, up to 2 |
| Shared events | 15 | 10 for one public event you are both going to, 15 for two or more |
| Mutual friends | 10 | 2 per mutual friend, up to 5 |
| Distance | 5 | 5 under 1 km, 4 under 3 km, 2 under 10 km |

If neither person has answered the questionnaire, interests and values are scaled up to cover its 40 points. Distance only counts when the other person's location is already visible to you on the map and you are sharing your own. It uses their shared spot (which may be rounded to about 500 m) and is shown only as a rough band. The scoring code lives in `backend/src/services/matching.js`.

## How it fits together

```mermaid
flowchart LR
    U[React app<br/>Vite, Redux, Leaflet] -- REST /api --> A[Express API]
    U <-- Socket.io<br/>chat, calls, live updates --> A
    A --> M[(MongoDB<br/>users, events, matches)]
    A --> S[matching.js<br/>explainable score]
    A --> P[Location privacy<br/>who sees you, rounding, 4h expiry]
```

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React 18, Vite, Redux Toolkit, Tailwind CSS, React Router, React Leaflet, Framer Motion |
| Backend | Node.js, Express, Socket.io, Mongoose, JWT auth, Multer + Sharp for uploads |
| Data | MongoDB, Redis |
| Dev | Docker Compose |
| Tests and CI | Vitest, Supertest, mongodb-memory-server, Testing Library, ESLint, GitHub Actions |

## Run it locally

You need Node 18+ and Docker.

```bash
# 1. Start MongoDB and Redis
docker-compose up -d mongo redis

# 2. Settings
cp .env.example .env                     # Docker: MongoDB user and JWT secrets
cp backend/.env.example backend/.env     # backend when run with npm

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

Demo login: `demo` (or `demo@tsn.example`) / `password123`. Every seeded demo user has the same password.

Demo users' map locations expire after 4 hours, like real ones. Run `node backend/seed-safe.js` again to bring them back.

To run everything in Docker instead: `docker-compose up -d`.

`demo.html` is a single-file clickable preview of the design that opens without a backend.

### Settings and secrets

`docker-compose.yml` reads the MongoDB user, password and JWT secrets from a root `.env` file. If there is no `.env`, it falls back to simple defaults (`root` / `password`, `dev-only-...` secrets) that are fine on your own machine and nowhere else. If you change the MongoDB user or password, change `MONGO_URI` in `backend/.env` to match.

The API will not start with `NODE_ENV=production` unless `JWT_SECRET` and `JWT_REFRESH_SECRET` are set to long random values. Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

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

`npm run lint` checks both apps with ESLint. GitHub Actions runs lint, tests and the frontend build on every push to `main` and every pull request (`.github/workflows/ci.yml`).

The backend tests start their own in-memory MongoDB, so Docker does not need to be running. The first run downloads a MongoDB binary (about 100 MB).

## Deploy

The plan: MongoDB on **Atlas** (free), the API on **Render** (free), the frontend on **Vercel** (free). The API needs a host that keeps WebSocket connections open for chat and live updates, so serverless functions will not work for it.

### 1. Database: MongoDB Atlas

1. Create a free **M0** cluster at [cloud.mongodb.com](https://cloud.mongodb.com).
2. Under **Database Access**, add a database user with a long random password.
3. Under **Network Access**, allow `0.0.0.0/0`. Render's free tier has no fixed outbound IP, so the password is what protects the database.
4. Click **Connect > Drivers** and copy the connection string. Put the password in and add the database name before the `?`, for example:
   `mongodb+srv://tsn:<password>@cluster0.abcde.mongodb.net/tsn?retryWrites=true&w=majority`

To load demo data into Atlas, run `MONGO_URI="<that string>" node backend/seed-safe.js` from your machine.

### 2. API: Render

1. Push the repo to GitHub.
2. In Render, choose **New > Blueprint** and pick the repo. It reads `render.yaml` and creates the `tsn-api` web service (root folder `backend`, health check `/api/health`). It also generates `JWT_SECRET` and `JWT_REFRESH_SECRET` for you.
3. When asked, set:
   - `MONGO_URI`: the Atlas connection string
   - `CLIENT_URL`: your Vercel URL (add it after step 3; several URLs can be separated by commas)
4. Deploy, then open `https://<your-service>.onrender.com/api/health`. It should say `ok`.

Free Render services go to sleep after about 15 minutes without traffic, so the first request after a break takes 30 to 50 seconds.

### 3. Frontend: Vercel

1. In Vercel, import the repo and set the **Root Directory** to `frontend`. Vercel detects Vite.
2. Add the environment variable `VITE_API_URL` = `https://<your-service>.onrender.com` (no trailing slash).
3. Deploy. `frontend/vercel.json` sends every page route to the app, so links like `/map` work on refresh.
4. Copy the Vercel URL into `CLIENT_URL` on Render and redeploy the API so it accepts requests from the site.

### Things to know

- **Uploads are not permanent yet.** Photos and videos are saved to the API server's disk, and Render wipes that disk on every deploy. For now, attach a persistent disk to the service (a paid Render feature) mounted at `/opt/render/project/src/backend/uploads`, or accept that uploads reset. Moving uploads to cloud storage is on the roadmap.
- **Secrets:** the API will not start in production without strong JWT secrets. Never commit `.env` files.
- **Redis** is in `docker-compose.yml` but the code does not use it yet, so production does not need it.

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
render.yaml      Render blueprint for the API
.github/         CI workflow
```

## Roadmap

- Matching that learns from who you actually meet and message
- Store uploads in cloud storage so they survive deploys

## Status

Early prototype. The core features work locally with demo data, the Map, Match and Events flows have tests, and CI runs on every push. Deploy steps are above.
