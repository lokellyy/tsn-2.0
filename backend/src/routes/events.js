import express from 'express';
import { protect, optionalAuth } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import Event from '../models/Event.js';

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

    res.json({ events });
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

    res.json({ events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/events - Create event
router.post('/', protect, upload.single('coverImage'), async (req, res) => {
  try {
    const { title, description, category, startDate, endDate, location, visibility, maxAttendees } = req.body;

    const event = await Event.create({
      creator: req.user._id,
      title,
      description,
      category,
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : undefined,
      location: JSON.parse(location),
      visibility: visibility || 'public',
      maxAttendees: maxAttendees ? parseInt(maxAttendees) : undefined,
      coverImage: req.file ? getFileUrl(req, req.file.path) : undefined,
      attendees: [{ user: req.user._id, status: 'going' }],
    });

    await event.populate('creator', 'username displayName avatar');
    res.status(201).json({ event });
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
    res.json({ event });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
