import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { createUser } from './helpers.js';

const newUser = { username: 'alice', email: 'alice@example.com', password: 'secret123', displayName: 'Alice' };

describe('auth', () => {
  it('registers a user and returns tokens without the password', async () => {
    const res = await request(app).post('/api/auth/register').send(newUser);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.username).toBe('alice');
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects a duplicate username or email', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    const res = await request(app).post('/api/auth/register').send({ ...newUser, username: 'alice2' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/email/);
  });

  it('rejects invalid input', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...newUser, email: 'nope', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('logs in with username or email', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    for (const login of ['alice', 'ALICE@example.com']) {
      const res = await request(app).post('/api/auth/login').send({ login, password: 'secret123' });
      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeTruthy();
    }
  });

  it('rejects a wrong password', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    const res = await request(app).post('/api/auth/login').send({ login: 'alice', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('protects /users/me', async () => {
    expect((await request(app).get('/api/users/me')).status).toBe(401);
    expect((await request(app).get('/api/users/me').set('Authorization', 'Bearer junk')).status).toBe(401);

    const { auth } = await createUser({ username: 'bob' });
    const res = await request(app).get('/api/users/me').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('bob');
    expect(res.body.user.password).toBeUndefined();
  });

  it('rotates refresh tokens and rejects a reused one', async () => {
    const reg = await request(app).post('/api/auth/register').send(newUser);
    const first = reg.body.refreshToken;

    // Wait a second so the new token has a different "issued at" time.
    await new Promise((r) => setTimeout(r, 1100));
    const refreshed = await request(app).post('/api/auth/refresh').send({ refreshToken: first });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(first);

    const reused = await request(app).post('/api/auth/refresh').send({ refreshToken: first });
    expect(reused.status).toBe(401);
  });

  it('rejects refresh tokens that were logged out or are not tokens at all', async () => {
    const reg = await request(app).post('/api/auth/register').send(newUser);
    await request(app).post('/api/auth/logout').send({ refreshToken: reg.body.refreshToken });
    const afterLogout = await request(app).post('/api/auth/refresh').send({ refreshToken: reg.body.refreshToken });
    expect(afterLogout.status).toBe(401);

    for (const refreshToken of ['garbage', undefined]) {
      const res = await request(app).post('/api/auth/refresh').send({ refreshToken });
      expect(res.status).toBe(401);
    }
  });
});
