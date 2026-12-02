import { describe, it, expect } from 'vitest';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/app.js';
import User from '../src/models/User.js';

const run = promisify(execFile);
const script = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));

// Runs a seed script, as the README does, against this file's in-memory MongoDB.
async function seed(name) {
  const { host, port, name: db } = mongoose.connection;
  await run(process.execPath, [script(name)], {
    env: { ...process.env, MONGO_URI: `mongodb://${host}:${port}/${db}` },
    timeout: 60000,
  });
}

const login = (login) => request(app).post('/api/auth/login').send({ login, password: 'password123' });

describe('seed scripts', () => {
  it('seed-safe.js on an empty database creates demo accounts you can log in to', async () => {
    expect(await User.countDocuments()).toBe(0);
    await seed('seed-safe.js');
    expect(await User.countDocuments()).toBeGreaterThan(10);

    // The README's demo login, by username and by email.
    expect((await login('demo')).status).toBe(200);
    expect((await login('demo@tsn.example')).status).toBe(200);
    expect((await login('jordanwu')).status).toBe(200);
  }, 90000);

  it('seed.js creates demo accounts you can log in to', async () => {
    await seed('seed.js');
    expect((await login('demo')).status).toBe(200);
  }, 90000);
});
