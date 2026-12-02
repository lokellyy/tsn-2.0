import express from 'express';
import { protect, optionalAuth } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import Event from '../models/Event.js';
import EventInvite from '../models/EventInvite.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { presentEvent, presentEvents } from '../services/eventView.js';
import { isValidCoords } from '../services/location.js';

const router = express.Router();

// GET /api/events - Events near location or upcoming
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { lng, lat, radius = 50000, page = 1, limit = 20, category } = req.query;

    let query = {
      startDate: { $gte: new Date() },
      isCancelled: false,
      visibility: 'public',
    };
    if (category) query.category = category;

    let eventsQuery = Event.find(query);

    if (lng && lat) {
      eventsQuery = Event.find({
        ...query,
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
            $maxDistance: parseInt(radius),
          },
        },
      });
    }

    const events = await eventsQuery
      .sort({ startDate: 1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('creator', 'username displayName avatar')
      .populate('attendees.user', 'username displayName avatar');

    res.json({ events: presentEvents(events, req.user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/events/tonight - Events happening tonight
router.get('/tonight', optionalAuth, async (req, res) => {
  try {
    const { lng, lat } = req.query;
    const tonight = new Date();
    tonight.setHours(0, 0, 0, 0);
    const endOfNight = new Date(tonight);
    endOfNight.setHours(23, 59, 59, 999);

    let query = {
      startDate: { $gte: tonight, $lte: endOfNight },
      isCancelled: false,
      visibility: 'public',
    };

    let eventsQuery = Event.find(query);
    if (lng && lat) {
      eventsQuery = Event.find({
        ...query,
        location: {
          $near: {
            $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
            $maxDistance: 30000,
          },
        },
      });
    }

    const events = await eventsQuery
      .limit(50)
      .populate('creator', 'username displayName avatar')
      .populate('attendees.user', 'username displayName avatar');

    res.json({ events: presentEvents(events, req.user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/events - Create event
router.post('/', protect, upload.single('coverImage'), async (req, res) => {
  try {
    const { title, description, category, startDate, endDate, location, visibility, maxAttendees } = req.body;

    let parsedLocation;
    try {
      parsedLocation = typeof location === 'string' ? JSON.parse(location) : location;
    } catch {
      parsedLocation = null;
    }
    const [lng, lat] = (parsedLocation?.coordinates || []).map(Number);
    if (!isValidCoords(lng, lat)) return res.status(400).json({ error: 'Pick a spot on the map for this event' });
    if (!title || !startDate) return res.status(400).json({ error: 'Title and start time are required' });

    const event = await Event.create({
      creator: req.user._id,
      title,
      description,
      category,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      location: { ...parsedLocation, type: 'Point', coordinates: [lng, lat] },
      visibility: visibility || 'public',
      maxAttendees: maxAttendees ? parseInt(maxAttendees) : undefined,
      coverImage: req.file ? getFileUrl(req, req.file.path) : undefined,
      attendees: [{ user: req.user._id, status: 'going' }],
    });

    await event.populate('creator', 'username displayName avatar');
    res.status(201).json({ event: presentEvent(event, req.user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Keep any invite in step with the person's RSVP.
async function syncInvite(eventId, userId, status) {
  const inviteStatus = status === 'going' ? 'going' : status === 'not_going' ? 'declined' : null;
  if (inviteStatus) await EventInvite.updateOne({ event: eventId, to: userId }, { status: inviteStatus });
}

// GET /api/events/invites/me - My pending invites to upcoming events
router.get('/invites/me', protect, async (req, res) => {
  try {
    const invites = await EventInvite.find({ to: req.user._id, status: 'pending' })
      .sort({ createdAt: -1 })
      .populate('from', 'username displayName avatar')
      .populate({
        path: 'event',
        populate: [
          { path: 'creator', select: 'username displayName avatar' },
          { path: 'attendees.user', select: 'username displayName avatar' },
        ],
      });
    const now = new Date();
    const upcoming = invites.filter((i) => i.event && !i.event.isCancelled && (i.event.endDate || i.event.startDate) >= new Date(now - 6 * 3600e3));
    res.json({
      invites: upcoming.map((i) => ({
        _id: i._id,
        from: i.from,
        status: i.status,
        createdAt: i.createdAt,
        event: presentEvent(i.event, req.user),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/events/invites/:inviteId/respond { status: 'going' | 'declined' }
router.post('/invites/:inviteId/respond', protect, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['going', 'declined'].includes(status)) return res.status(400).json({ error: 'Status must be going or declined' });
    const invite = await EventInvite.findOne({ _id: req.params.inviteId, to: req.user._id });
    if (!invite) return res.status(404).json({ error: 'Invite not found' });

    const event = await Event.findById(invite.event);
    if (!event || event.isCancelled) return res.status(404).json({ error: 'Event not found' });

    if (status === 'going') {
      const going = event.attendees.filter((a) => a.status === 'going').length;
      const existing = event.attendees.find((a) => a.user.toString() === req.user._id.toString());
      if (existing?.status !== 'going' && event.maxAttendees && going >= event.maxAttendees) {
        return res.status(400).json({ error: 'Event is full' });
      }
      if (existing) existing.status = 'going';
      else event.attendees.push({ user: req.user._id, status: 'going' });
      await event.save();
    }
    invite.status = status;
    await invite.save();
    res.json({ invite: { _id: invite._id, status: invite.status } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/events/:id/invite { userIds: [] } - Invite friends. Only mutual
// friends can be invited, and only by someone going or interested (or the host).
router.post('/:id/invite', protect, async (req, res) => {
  try {
    const userIds = Array.isArray(req.body.userIds) ? req.body.userIds.map(String) : [];
    if (userIds.length === 0) return res.status(400).json({ error: 'Choose at least one friend' });
    if (userIds.length > 50) return res.status(400).json({ error: 'Too many invites at once' });

    const event = await Event.findById(req.params.id);
    if (!event || event.isCancelled) return res.status(404).json({ error: 'Event not found' });

    const me = req.user._id.toString();
    const isHost = event.creator.toString() === me;
    const myRsvp = event.attendees.find((a) => a.user.toString() === me);
    if (!isHost && !['going', 'interested'].includes(myRsvp?.status)) {
      return res.status(403).json({ error: 'RSVP to the event before inviting friends' });
    }

    const myFriends = new Set((req.user.friends || []).map(String));
    const candidates = await User.find({ _id: { $in: userIds.filter((id) => myFriends.has(id)) }, friends: req.user._id }).select('_id');
    const alreadyThere = new Set(event.attendees.filter((a) => a.status !== 'not_going').map((a) => a.user.toString()));
    const targets = candidates.map((u) => u._id).filter((id) => !alreadyThere.has(id.toString()));

    let invited = 0;
    for (const to of targets) {
      const result = await EventInvite.updateOne(
        { event: event._id, to },
        { $setOnInsert: { from: req.user._id, status: 'pending' } },
        { upsert: true }
      );
      if (result.upsertedCount) {
        invited += 1;
        await Notification.create({ recipient: to, sender: req.user._id, type: 'event_invite', refModel: 'Event', refId: event._id, text: event.title });
        req.app.get('io')?.to(`user:${to}`).emit('notification:new', { type: 'event_invite', sender: req.user._id, eventId: event._id });
      }
    }

    res.json({ invited, skipped: userIds.length - invited });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/events/:id/attend
router.post('/:id/attend', protect, async (req, res) => {
  try {
    const { status = 'going' } = req.body;
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found' });

    if (event.maxAttendees && event.attendees.filter((a) => a.status === 'going').length >= event.maxAttendees) {
      return res.status(400).json({ error: 'Event is full' });
    }

    const existing = event.attendees.find((a) => a.user.toString() === req.user._id.toString());
    if (existing) {
      existing.status = status;
    } else {
      event.attendees.push({ user: req.user._id, status });
    }
    await event.save();
    await syncInvite(event._id, req.user._id, status);

    res.json({ status, attendeeCount: event.attendees.filter((a) => a.status === 'going').length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/events/:id
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('creator', 'username displayName avatar')
      .populate('attendees.user', 'username displayName avatar');
    if (!event) return res.status(404).json({ error: 'Event not found' });
    res.json({ event: presentEvent(event, req.user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
