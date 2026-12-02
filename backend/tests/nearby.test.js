import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { createUser } from './helpers.js';

const at = (coordinates, share = true) => ({
  location: { type: 'Point', coordinates, shareLocation: share },
  privacy: { locationSharing: share },
});

describe('GET /api/users/nearby', () => {
  it('is reachable (not swallowed by the /:username route)', async () => {
    const me = await createUser();
    const res = await request(app).get('/api/users/nearby?lat=40.73&lng=-73.99').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.users).toEqual([]);
  });

  it('needs a login', async () => {
    const res = await request(app).get('/api/users/nearby?lat=40.73&lng=-73.99');
    expect(res.status).toBe(401);
  });

  it('returns people who share their location within the radius, but not me', async () => {
    const me = await createUser(at([-73.99, 40.73]));
    const near = await createUser(at([-73.995, 40.735]));
    await createUser(at([-73.99, 40.731], false)); // not sharing
    await createUser(at([-75.1, 40.0])); // too far

    const res = await request(app).get('/api/users/nearby?lat=40.73&lng=-73.99&radius=5000').set(me.auth);
    expect(res.status).toBe(200);
    expect(res.body.users.map((u) => u._id)).toEqual([near.user.id]);
    expect(res.body.users[0].location.coordinates).toHaveLength(2);
    expect(res.body.users[0].email).toBeUndefined();
  });
});
