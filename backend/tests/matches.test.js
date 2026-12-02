import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import Match from '../src/models/Match.js';
import Conversation from '../src/models/Conversation.js';
import User from '../src/models/User.js';
import { locationUpdate } from '../src/services/location.js';
import { createUser } from './helpers.js';

const done = (lookingFor, extra = {}) => ({
  matchingProfile: { questionnaireDone: true, lookingFor, ...extra },
});

describe('matches API', () => {
  it('serves the questionnaire', async () => {
    const res = await request(app).get('/api/matches/questionnaire');
    expect(res.status).toBe(200);
    expect(res.body.questions).toHaveLength(12);
  });

  it('shows "dating" profiles under the romantic type, sorted by score', async () => {
    const me = await createUser(done('all', { interests: ['Music', 'Art'] }));
    const close = await createUser(done('dating', { interests: ['Music', 'Art'] }));
    const far = await createUser(done('dating', { interests: ['Golf'] }));
    await createUser(done('friends'));
    await createUser({ matchingProfile: { questionnaireDone: false, lookingFor: 'dating' } });

    const res = await request(app).get('/api/matches/candidates?type=romantic').set(me.auth);
    expect(res.status).toBe(200);
    const ids = res.body.candidates.map((c) => c._id);
    expect(ids).toEqual([close.user.id, far.user.id]);
    expect(res.body.candidates[0].compatibilityScore).toBeGreaterThan(res.body.candidates[1].compatibilityScore);
    expect(res.body.candidates[0].sharedInterests).toEqual(['Music', 'Art']);
  });

  it('shows "friends" profiles under the friendship type', async () => {
    const me = await createUser(done('all'));
    const friend = await createUser(done('friends'));
    await createUser(done('dating'));
    const res = await request(app).get('/api/matches/candidates?type=friendship').set(me.auth);
    expect(res.body.candidates.map((c) => c._id)).toEqual([friend.user.id]);
  });

  it('creates a match and a conversation when both people like each other', async () => {
    const a = await createUser(done('all'));
    const b = await createUser(done('all'));

    const first = await request(app).post('/api/matches/swipe').set(a.auth).send({ targetId: b.user.id, action: 'like' });
    expect(first.body.isMatch).toBe(false);

    const second = await request(app).post('/api/matches/swipe').set(b.auth).send({ targetId: a.user.id, action: 'like' });
    expect(second.body.isMatch).toBe(true);

    const match = await Match.findOne({ users: { $all: [a.user._id, b.user._id] } });
    expect(match.status).toBe('matched');
    expect(await Conversation.countDocuments()).toBe(1);

    const list = await request(app).get('/api/matches').set(a.auth);
    expect(list.body.matches).toHaveLength(1);
  });

  it('does not match when one person passes, and hides swiped people from candidates', async () => {
    const a = await createUser(done('all'));
    const b = await createUser(done('all'));
    await request(app).post('/api/matches/swipe').set(a.auth).send({ targetId: b.user.id, action: 'pass' });
    const res = await request(app).post('/api/matches/swipe').set(b.auth).send({ targetId: a.user.id, action: 'like' });
    expect(res.body.isMatch).toBe(false);

    const candidates = await request(app).get('/api/matches/candidates').set(a.auth);
    expect(candidates.body.candidates).toHaveLength(0);
  });

  it('refuses to swipe on yourself', async () => {
    const a = await createUser(done('all'));
    const res = await request(app).post('/api/matches/swipe').set(a.auth).send({ targetId: a.user.id, action: 'like' });
    expect(res.status).toBe(400);
  });
});

describe('matching v2 signals', () => {
  const NEAR_A = [-73.99, 40.73];
  const NEAR_B = [-73.995, 40.735]; // ~700 m away

  async function share(u, coords, visibility = 'everyone') {
    await User.findByIdAndUpdate(u.user._id, {
      'privacy.location.visibility': visibility,
      'privacy.location.precision': 'exact',
      ...locationUpdate(coords, 'exact').$set,
    });
  }

  it('never sends private scoring fields to the client', async () => {
    const me = await createUser(done('all'));
    const them = await createUser(done('all'));
    await share(them, NEAR_B);
    const [c] = (await request(app).get('/api/matches/candidates').set(me.auth)).body.candidates;
    expect(c._id).toBe(them.user.id);
    for (const field of ['friends', 'blocked', 'sharedLocation', 'privacy', 'email']) expect(c[field]).toBeUndefined();
    expect(c.location.coordinates).toBeUndefined();
    expect(c.breakdown.length).toBeGreaterThan(0);
  });

  it('counts mutual friends and explains it', async () => {
    const me = await createUser(done('all'));
    const them = await createUser(done('all'));
    const f1 = await createUser();
    const f2 = await createUser();
    await User.findByIdAndUpdate(me.user._id, { friends: [f1.user._id, f2.user._id] });
    await User.findByIdAndUpdate(them.user._id, { friends: [f1.user._id, f2.user._id] });
    const [c] = (await request(app).get('/api/matches/candidates').set(me.auth)).body.candidates;
    expect(c.breakdown.find((b) => b.key === 'friends').points).toBe(4);
    expect(c.reasons).toContain('2 mutual friends');
  });

  it('uses distance only when their spot is visible to me and I am sharing', async () => {
    const me = await createUser(done('all'));
    const them = await createUser(done('all'));
    const distancePoints = async () =>
      (await request(app).get('/api/matches/candidates').set(me.auth)).body.candidates[0].breakdown.find((b) => b.key === 'distance').points;

    await share(them, NEAR_B, 'friends'); // not my friend, so hidden from me
    await share(me, NEAR_A);
    expect(await distancePoints()).toBe(0);

    await share(them, NEAR_B, 'everyone');
    expect(await distancePoints()).toBe(5);

    await User.findByIdAndUpdate(me.user._id, { 'privacy.location.visibility': 'off' });
    expect(await distancePoints()).toBe(0);
  });

  it('stores the reasons on the match', async () => {
    const a = await createUser(done('all', { interests: ['Music'] }));
    const b = await createUser(done('all', { interests: ['Music'] }));
    await request(app).post('/api/matches/swipe').set(a.auth).send({ targetId: b.user.id, action: 'like' });
    await request(app).post('/api/matches/swipe').set(b.auth).send({ targetId: a.user.id, action: 'like' });
    const match = await Match.findOne();
    expect(match.reasons).toEqual(['Both into Music']);
  });
});
