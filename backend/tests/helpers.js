import User from '../src/models/User.js';
import { generateTokens } from '../src/middleware/auth.js';

let counter = 0;

// Creates a user and returns it with a valid access token.
export async function createUser(overrides = {}) {
  counter += 1;
  const user = await User.create({
    username: `user${counter}`,
    email: `user${counter}@example.com`,
    password: 'password123',
    displayName: `User ${counter}`,
    ...overrides,
  });
  const { accessToken } = generateTokens(user._id);
  return { user, token: accessToken, auth: { Authorization: `Bearer ${accessToken}` } };
}

// Today at the given local hour (the /tonight route uses server-local midnight).
export function todayAt(hour) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return d;
}

export function daysFromNow(days, hour = 20) {
  const d = todayAt(hour);
  d.setDate(d.getDate() + days);
  return d;
}
