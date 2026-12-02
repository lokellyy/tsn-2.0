import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import User from '../src/models/User.js';
import { locationUpdate, snapToGrid, distanceMeters, LOCATION_TTL_HOURS } from '../src/services/location.js';
import { createUser } from './helpers.js';

const ME = [-73.99, 40.73];
const NEAR = [-73.98571, 40.74841]; // ~2 km away
const FAR = [-75.1, 40.0];

// Creates a user who is sharing a location right now.
async function sharer(coords, visibility = 'everyone', precision = 'exact', extra = {}) {
  const u = await createUser({ privacy: { location: { visibility, precision } }, ...extra });
  await User.findByIdAndUpdate(u.user._id, locationUpdate(coords, precision));
  return u;
}

const nearby = (auth, radius = 5000) =>
  request(app).get(`/api/users/nearby?lng=${ME[0]}&lat=${ME[1]}&radius=${radius}`).set(auth);

describe('GET /api/users/nearby', () => {
  it('is reachable (not swallowed by the /:username route) and needs a login', async () => {
    const me = await createUser();
    expect((await nearby(me.auth)).status).toBe(200);
    expect((await request(app).get('/api/users/nearby?lat=40.73&lng=-73.99')).status).toBe(401);
  });

  it('requires valid coordinates', async () => {
    const me = await createUser();
    expect((await request(app).get('/api/users/nearby').set(me.auth)).status).toBe(400);
    expect((await request(app).get('/api/users/nearby?lat=200&lng=0').set(me.auth)).status).toBe(400);
  });

  it('shows "everyone" sharers within the radius, nearest first, never me', async () => {
    const me = await sharer(ME);
    const a = await sharer(NEAR);
    const b = await sharer([-73.991, 40.731]);
    await sharer(FAR);

    const res = await nearby(me.auth);
    expect(res.body.users.map((u) => u._id)).toEqual([b.user.id, a.user.id]);
    expect(res.body.users[0].email).toBeUndefined();
  });

  it('never returns people with sharing off (the default)', async () => {
    const me = await createUser();
    const off = await createUser();
    // Even with a stored location, 'off' hides them.
    await User.findByIdAndUpdate(off.user._id, locationUpdate(NEAR, 'exact'));
    expect((await nearby(me.auth)).body.users).toEqual([]);
  });

  it('shows "friends" sharers only to their friends', async () => {
    const me = await createUser();
    const stranger = await createUser();
    const friend = await sharer(NEAR, 'friends', 'exact', { friends: [me.user._id] });
    await User.findByIdAndUpdate(me.user._id, { friends: [friend.user._id] });

    const forMe = await nearby(me.auth);
    expect(forMe.body.users.map((u) => u._id)).toEqual([friend.user.id]);
    expect(forMe.body.users[0].isFriend).toBe(true);
    expect((await nearby(stranger.auth)).body.users).toEqual([]);
  });

  it('only ever returns the ~500 m grid point for approximate sharers', async () => {
    const me = await createUser();
    await sharer(NEAR, 'everyone', 'approximate');
    const [u] = (await nearby(me.auth)).body.users;
    expect(u.location.coordinates).toEqual(snapToGrid(NEAR));
    expect(u.location.coordinates).not.toEqual(NEAR);
    expect(u.location.approximate).toBe(true);
  });

  it('cannot be probed with a tiny radius to find the exact point', async () => {
    const me = await createUser();
    await sharer(NEAR, 'everyone', 'approximate');
    // The search runs on the grid point, so a 100 m circle on the exact point finds nothing.
    expect(distanceMeters(NEAR, snapToGrid(NEAR))).toBeGreaterThan(100);
    const res = await request(app)
      .get(`/api/users/nearby?lng=${NEAR[0]}&lat=${NEAR[1]}&radius=100`)
      .set(me.auth);
    expect(res.body.users).toEqual([]);
  });

  it(`drops locations older than ${LOCATION_TTL_HOURS} hours`, async () => {
    const me = await createUser();
    const old = new Date(Date.now() - (LOCATION_TTL_HOURS * 60 + 1) * 60 * 1000);
    const u = await createUser({ privacy: { location: { visibility: 'everyone', precision: 'exact' } } });
    await User.findByIdAndUpdate(u.user._id, locationUpdate(NEAR, 'exact', { now: old }));
    expect((await nearby(me.auth)).body.users).toEqual([]);
  });

  it('hides people I blocked and people who blocked me', async () => {
    const me = await createUser();
    const blockedByMe = await sharer(NEAR);
    await sharer([-73.991, 40.731], 'everyone', 'exact', { blocked: [me.user._id] });
    await User.findByIdAndUpdate(me.user._id, { blocked: [blockedByMe.user._id] });
    expect((await nearby(me.auth)).body.users).toEqual([]);
  });
});

describe('location settings and sharing', () => {
  it('defaults to off and stores nothing while off', async () => {
    const me = await createUser();
    const status = await request(app).get('/api/users/me/location').set(me.auth);
    expect(status.body.location).toMatchObject({ visibility: 'off', precision: 'approximate', sharing: false });

    const put = await request(app).put('/api/users/me/location').set(me.auth).send({ lat: NEAR[1], lng: NEAR[0] });
    expect(put.body.stored).toBe(false);
    const user = await User.findById(me.user._id);
    expect(user.location.updatedAt).toBeUndefined();
    expect(user.sharedLocation?.coordinates).toBeUndefined();
  });

  it('shares after turning it on, then forgets the position when turned off', async () => {
    const me = await createUser();
    const viewer = await createUser();

    await request(app).put('/api/users/settings/location').set(me.auth).send({ visibility: 'everyone' });
    const put = await request(app).put('/api/users/me/location').set(me.auth).send({ lat: NEAR[1], lng: NEAR[0] });
    expect(put.body.stored).toBe(true);
    expect(put.body.location.sharing).toBe(true);
    expect(put.body.location.expiresAt).toBeTruthy();
    expect((await nearby(viewer.auth)).body.users).toHaveLength(1);

    await request(app).put('/api/users/settings/location').set(me.auth).send({ visibility: 'off' });
    expect((await nearby(viewer.auth)).body.users).toEqual([]);
    const user = await User.findById(me.user._id);
    expect(user.location.coordinates).toEqual([0, 0]);
    expect(user.location.updatedAt).toBeUndefined();
  });

  it('re-derives the shared point when precision changes', async () => {
    const me = await createUser();
    const viewer = await createUser();
    await request(app).put('/api/users/settings/location').set(me.auth).send({ visibility: 'everyone', precision: 'exact' });
    await request(app).put('/api/users/me/location').set(me.auth).send({ lat: NEAR[1], lng: NEAR[0] });
    expect((await nearby(viewer.auth)).body.users[0].location.coordinates).toEqual(NEAR);

    await request(app).put('/api/users/settings/location').set(me.auth).send({ precision: 'approximate' });
    expect((await nearby(viewer.auth)).body.users[0].location.coordinates).toEqual(snapToGrid(NEAR));
  });

  it('DELETE /me/location stops sharing immediately', async () => {
    const me = await sharer(NEAR);
    const viewer = await createUser();
    await request(app).delete('/api/users/me/location').set(me.auth);
    expect((await nearby(viewer.auth)).body.users).toEqual([]);
  });

  it('rejects bad settings and bad coordinates', async () => {
    const me = await createUser();
    expect((await request(app).put('/api/users/settings/location').set(me.auth).send({ visibility: 'public' })).status).toBe(400);
    expect((await request(app).put('/api/users/settings/location').set(me.auth).send({ precision: 'fuzzy' })).status).toBe(400);
    expect((await request(app).put('/api/users/me/location').set(me.auth).send({ lat: 'x', lng: 1 })).status).toBe(400);
  });
});

describe('location never leaks through other routes', () => {
  it('public profiles do not include coordinates or privacy settings', async () => {
    const me = await createUser();
    const target = await sharer(NEAR, 'everyone', 'approximate', { username: 'target' });
    const res = await request(app).get('/api/users/target').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.user.location?.coordinates).toBeUndefined();
    expect(res.body.user.sharedLocation).toBeUndefined();
    expect(res.body.user.privacy).toBeUndefined();
    expect(target).toBeTruthy();
  });

  it('profile updates cannot set location directly', async () => {
    const me = await createUser();
    await request(app).put('/api/users/profile').set(me.auth).send({ location: { coordinates: NEAR, updatedAt: new Date() } });
    const user = await User.findById(me.user._id);
    expect(user.location.updatedAt).toBeUndefined();
  });

  it('privacy settings route cannot change location visibility', async () => {
    const me = await createUser();
    await request(app).put('/api/users/settings/privacy').set(me.auth).send({ location: { visibility: 'everyone' }, onlineStatus: false });
    const user = await User.findById(me.user._id);
    expect(user.privacy.location.visibility).toBe('off');
    expect(user.privacy.onlineStatus).toBe(false);
  });
});
