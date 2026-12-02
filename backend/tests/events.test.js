import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import Event from '../src/models/Event.js';
import { createUser, todayAt, daysFromNow } from './helpers.js';

// Lower Manhattan, and a point about 100 km away
const NYC = [-73.99, 40.73];
const FAR = [-75.1, 40.0];

async function makeEvent(creator, overrides = {}) {
  return Event.create({
    creator,
    title: 'Event',
    startDate: todayAt(21),
    location: { type: 'Point', coordinates: NYC },
    ...overrides,
  });
}

describe('GET /api/events/tonight', () => {
  it('returns only public, active events happening today', async () => {
    const { user } = await createUser();
    await makeEvent(user._id, { title: 'Tonight' });
    await makeEvent(user._id, { title: 'Tomorrow', startDate: daysFromNow(1) });
    await makeEvent(user._id, { title: 'Yesterday', startDate: daysFromNow(-1) });
    await makeEvent(user._id, { title: 'Cancelled', isCancelled: true });
    await makeEvent(user._id, { title: 'Private', visibility: 'invite_only' });

    const res = await request(app).get('/api/events/tonight');
    expect(res.status).toBe(200);
    expect(res.body.events.map((e) => e.title)).toEqual(['Tonight']);
  });

  it('filters to events within 30 km when a location is given', async () => {
    const { user } = await createUser();
    await makeEvent(user._id, { title: 'Near' });
    await makeEvent(user._id, { title: 'Far', location: { type: 'Point', coordinates: FAR } });

    const res = await request(app).get(`/api/events/tonight?lng=${NYC[0]}&lat=${NYC[1]}`);
    expect(res.body.events.map((e) => e.title)).toEqual(['Near']);
  });

  it('shows the host with public profile fields only', async () => {
    const { user } = await createUser({ displayName: 'Host' });
    await makeEvent(user._id, { attendees: [{ user: user._id, status: 'going' }] });

    const res = await request(app).get('/api/events/tonight');
    const attendee = res.body.events[0].attendees[0].user;
    expect(attendee.displayName).toBe('Host');
    expect(attendee.email).toBeUndefined();
    expect(res.body.events[0].goingCount).toBe(1);
  });
});

describe('POST /api/events/:id/attend', () => {
  it('adds and updates an RSVP', async () => {
    const host = await createUser();
    const guest = await createUser();
    const event = await makeEvent(host.user._id);

    let res = await request(app).post(`/api/events/${event.id}/attend`).set(guest.auth).send({ status: 'going' });
    expect(res.body.attendeeCount).toBe(1);

    res = await request(app).post(`/api/events/${event.id}/attend`).set(guest.auth).send({ status: 'interested' });
    expect(res.body.attendeeCount).toBe(0);
    expect((await Event.findById(event.id)).attendees).toHaveLength(1);
  });

  it('refuses when the event is full', async () => {
    const host = await createUser();
    const guest = await createUser();
    const event = await makeEvent(host.user._id, { maxAttendees: 1, attendees: [{ user: host.user._id, status: 'going' }] });
    const res = await request(app).post(`/api/events/${event.id}/attend`).set(guest.auth).send({});
    expect(res.status).toBe(400);
  });
});
