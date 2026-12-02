import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import Event from '../src/models/Event.js';
import EventInvite from '../src/models/EventInvite.js';
import Notification from '../src/models/Notification.js';
import User from '../src/models/User.js';
import { createUser, todayAt } from './helpers.js';

const NYC = [-73.99, 40.73];

async function befriend(a, b) {
  await User.findByIdAndUpdate(a.user._id, { $addToSet: { friends: b.user._id } });
  await User.findByIdAndUpdate(b.user._id, { $addToSet: { friends: a.user._id } });
}

const makeEvent = (creator, overrides = {}) =>
  Event.create({
    creator,
    title: 'Rooftop',
    startDate: todayAt(21),
    location: { type: 'Point', coordinates: NYC },
    attendees: [{ user: creator, status: 'going' }],
    ...overrides,
  });

describe('attendee privacy', () => {
  it('shows counts to everyone but names only for friends, the host and me', async () => {
    const host = await createUser();
    const me = await createUser();
    const friend = await createUser({ displayName: 'My Friend' });
    const stranger = await createUser({ displayName: 'Stranger' });
    await befriend(me, friend);
    const event = await makeEvent(host.user._id, {
      attendees: [
        { user: host.user._id, status: 'going' },
        { user: friend.user._id, status: 'going' },
        { user: stranger.user._id, status: 'going' },
        { user: me.user._id, status: 'interested' },
      ],
    });

    const res = await request(app).get(`/api/events/${event.id}`).set(me.auth);
    const e = res.body.event;
    expect(e.goingCount).toBe(3);
    expect(e.interestedCount).toBe(1);
    expect(e.myStatus).toBe('interested');
    const names = e.attendees.map((a) => a.user._id);
    expect(names).toEqual(expect.arrayContaining([host.user.id, friend.user.id, me.user.id]));
    expect(names).not.toContain(stranger.user.id);
    expect(e.friendsGoing.map((u) => u.displayName)).toEqual(['My Friend']);

    const anon = await request(app).get(`/api/events/${event.id}`);
    expect(anon.body.event.attendees.map((a) => a.user._id)).toEqual([host.user.id]);
    expect(anon.body.event.goingCount).toBe(3);
  });

  it('applies to the tonight list too', async () => {
    const host = await createUser();
    const stranger = await createUser();
    const me = await createUser();
    await makeEvent(host.user._id, { attendees: [{ user: host.user._id, status: 'going' }, { user: stranger.user._id, status: 'going' }] });
    const res = await request(app).get('/api/events/tonight').set(me.auth);
    expect(res.body.events[0].attendees).toHaveLength(1);
    expect(res.body.events[0].goingCount).toBe(2);
  });
});

describe('inviting friends', () => {
  it('lets a going attendee invite mutual friends, once each, with a notification', async () => {
    const host = await createUser();
    const me = await createUser();
    const friend = await createUser();
    const stranger = await createUser();
    await befriend(me, friend);
    const event = await makeEvent(host.user._id);
    await request(app).post(`/api/events/${event.id}/attend`).set(me.auth).send({ status: 'going' });

    const res = await request(app).post(`/api/events/${event.id}/invite`).set(me.auth)
      .send({ userIds: [friend.user.id, stranger.user.id] });
    expect(res.status).toBe(200);
    expect(res.body.invited).toBe(1);

    const again = await request(app).post(`/api/events/${event.id}/invite`).set(me.auth).send({ userIds: [friend.user.id] });
    expect(again.body.invited).toBe(0);
    expect(await EventInvite.countDocuments()).toBe(1);
    expect(await Notification.countDocuments({ recipient: friend.user._id, type: 'event_invite' })).toBe(1);
  });

  it('does not invite one-way "friends"', async () => {
    const host = await createUser();
    const me = await createUser();
    const other = await createUser();
    await User.findByIdAndUpdate(me.user._id, { friends: [other.user._id] }); // not mutual
    const event = await makeEvent(host.user._id);
    await request(app).post(`/api/events/${event.id}/attend`).set(me.auth).send({ status: 'going' });
    const res = await request(app).post(`/api/events/${event.id}/invite`).set(me.auth).send({ userIds: [other.user.id] });
    expect(res.body.invited).toBe(0);
  });

  it('requires an RSVP (or being the host) before inviting', async () => {
    const host = await createUser();
    const me = await createUser();
    const friend = await createUser();
    await befriend(me, friend);
    await befriend(host, friend);
    const event = await makeEvent(host.user._id);

    const denied = await request(app).post(`/api/events/${event.id}/invite`).set(me.auth).send({ userIds: [friend.user.id] });
    expect(denied.status).toBe(403);
    const hostRes = await request(app).post(`/api/events/${event.id}/invite`).set(host.auth).send({ userIds: [friend.user.id] });
    expect(hostRes.body.invited).toBe(1);
  });

  it('lists my pending invites and accepting marks me going', async () => {
    const host = await createUser();
    const me = await createUser();
    await befriend(host, me);
    const event = await makeEvent(host.user._id, { title: 'Late show' });
    await request(app).post(`/api/events/${event.id}/invite`).set(host.auth).send({ userIds: [me.user.id] });

    const list = await request(app).get('/api/events/invites/me').set(me.auth);
    expect(list.body.invites).toHaveLength(1);
    expect(list.body.invites[0].event.title).toBe('Late show');
    expect(list.body.invites[0].from._id).toBe(host.user.id);

    const accept = await request(app).post(`/api/events/invites/${list.body.invites[0]._id}/respond`).set(me.auth).send({ status: 'going' });
    expect(accept.body.invite.status).toBe('going');
    const updated = await Event.findById(event.id);
    expect(updated.attendees.find((a) => a.user.equals(me.user._id)).status).toBe('going');
    expect((await request(app).get('/api/events/invites/me').set(me.auth)).body.invites).toHaveLength(0);
  });

  it('declining leaves the RSVP alone, and nobody else can answer my invite', async () => {
    const host = await createUser();
    const me = await createUser();
    const other = await createUser();
    await befriend(host, me);
    const event = await makeEvent(host.user._id);
    await request(app).post(`/api/events/${event.id}/invite`).set(host.auth).send({ userIds: [me.user.id] });
    const invite = await EventInvite.findOne();

    expect((await request(app).post(`/api/events/invites/${invite.id}/respond`).set(other.auth).send({ status: 'going' })).status).toBe(404);
    await request(app).post(`/api/events/invites/${invite.id}/respond`).set(me.auth).send({ status: 'declined' });
    expect((await Event.findById(event.id)).attendees).toHaveLength(1);
  });

  it('RSVPing going from the event marks the invite accepted', async () => {
    const host = await createUser();
    const me = await createUser();
    await befriend(host, me);
    const event = await makeEvent(host.user._id);
    await request(app).post(`/api/events/${event.id}/invite`).set(host.auth).send({ userIds: [me.user.id] });
    await request(app).post(`/api/events/${event.id}/attend`).set(me.auth).send({ status: 'going' });
    expect((await EventInvite.findOne()).status).toBe('going');
  });
});

describe('creating events', () => {
  it('needs map coordinates', async () => {
    const me = await createUser();
    const bad = await request(app).post('/api/events').set(me.auth)
      .field('title', 'Party').field('startDate', todayAt(22).toISOString())
      .field('location', JSON.stringify({ venue: 'Somewhere' }));
    expect(bad.status).toBe(400);

    const good = await request(app).post('/api/events').set(me.auth)
      .field('title', 'Party').field('startDate', todayAt(22).toISOString())
      .field('location', JSON.stringify({ venue: 'Somewhere', coordinates: NYC }));
    expect(good.status).toBe(201);
    expect(good.body.event.location.coordinates).toEqual(NYC);
    expect(good.body.event.myStatus).toBe('going');
  });
});

describe('Match context', () => {
  it('tells me which public events a candidate and I are both going to', async () => {
    const done = { matchingProfile: { questionnaireDone: true, lookingFor: 'all' } };
    const me = await createUser(done);
    const them = await createUser(done);
    const host = await createUser();
    await makeEvent(host.user._id, {
      title: 'Both going',
      attendees: [{ user: me.user._id, status: 'going' }, { user: them.user._id, status: 'going' }],
    });
    await makeEvent(host.user._id, {
      title: 'Only interested',
      attendees: [{ user: me.user._id, status: 'going' }, { user: them.user._id, status: 'interested' }],
    });
    await makeEvent(host.user._id, {
      title: 'Private',
      visibility: 'invite_only',
      attendees: [{ user: me.user._id, status: 'going' }, { user: them.user._id, status: 'going' }],
    });

    const res = await request(app).get('/api/matches/candidates?type=friendship').set(me.auth);
    expect(res.body.candidates[0].sharedEvents.map((e) => e.title)).toEqual(['Both going']);
  });
});
