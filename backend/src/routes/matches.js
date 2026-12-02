import express from 'express';
import { protect } from '../middleware/auth.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Notification from '../models/Notification.js';
import Event from '../models/Event.js';
import { startOfToday } from '../services/eventView.js';
import { QUESTIONNAIRE, LOOKING_FOR_BY_TYPE, calcCompatibility } from '../services/matching.js';

const router = express.Router();

// GET /api/matches/questionnaire
router.get('/questionnaire', (req, res) => {
  res.json({ questions: QUESTIONNAIRE });
});

// POST /api/matches/questionnaire - Submit answers
router.post('/questionnaire', protect, async (req, res) => {
  try {
    const { answers, lookingFor, interests, values } = req.body;

    await User.findByIdAndUpdate(req.user._id, {
      'matchingProfile.questionnaireAnswers': answers,
      'matchingProfile.questionnaireDone': true,
      'matchingProfile.lookingFor': lookingFor,
      'matchingProfile.interests': interests || [],
      'matchingProfile.values': values || [],
    });

    res.json({ message: 'Questionnaire saved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/matches/questionnaire - Reset so user can retake
router.delete('/questionnaire', protect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      'matchingProfile.questionnaireDone': false,
      'matchingProfile.questionnaireAnswers': {},
    });
    res.json({ message: 'Questionnaire reset' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/matches/candidates - Get swipe candidates
router.get('/candidates', protect, async (req, res) => {
  try {
    const { type = 'romantic' } = req.query;
    const currentUser = await User.findById(req.user._id).select('matchingProfile friends blocked');

    const swipedMatches = await Match.find({ users: req.user._id }).select('users');
    const swipedUserIds = swipedMatches.flatMap((m) => m.users.map((u) => u.toString())).filter((id) => id !== req.user._id.toString());

    const excluded = [req.user._id, ...swipedUserIds, ...(currentUser.blocked || [])];

    const candidates = await User.find({
      _id: { $nin: excluded },
      'matchingProfile.questionnaireDone': true,
      'matchingProfile.lookingFor': { $in: [LOOKING_FOR_BY_TYPE[type] || type, 'all'] },
    })
      .select('username displayName avatar bio dateOfBirth headline matchingProfile location.city')
      .limit(20);

    // Public events from today on that I'm going to, to show "you're both going to X".
    const myEvents = await Event.find({
      startDate: { $gte: startOfToday() },
      isCancelled: false,
      visibility: 'public',
      attendees: { $elemMatch: { user: req.user._id, status: 'going' } },
    }).select('title startDate attendees');

    const scoredCandidates = candidates.map((candidate) => {
      const { score, sharedInterests, sharedValues } = calcCompatibility(currentUser, candidate);
      const sharedEvents = myEvents
        .filter((e) => e.attendees.some((a) => a.status === 'going' && a.user.toString() === candidate.id))
        .map((e) => ({ _id: e._id, title: e.title, startDate: e.startDate }));
      return { ...candidate.toObject(), compatibilityScore: score, sharedInterests, sharedValues, sharedEvents };
    });

    scoredCandidates.sort((a, b) => b.compatibilityScore - a.compatibilityScore);
    res.json({ candidates: scoredCandidates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/matches/swipe - Like or pass
router.post('/swipe', protect, async (req, res) => {
  try {
    const { targetId, action, type = 'romantic' } = req.body; // action: 'like' | 'pass'

    if (targetId === req.user._id.toString()) return res.status(400).json({ error: 'Cannot swipe yourself' });

    // Find or create match record between these two users
    let match = await Match.findOne({
      users: { $all: [req.user._id, targetId] },
      type,
    });

    if (!match) {
      match = await Match.create({
        users: [req.user._id, targetId],
        type,
        status: 'pending',
      });
    }

    if (action === 'like') {
      match.likedBy.addToSet(req.user._id);
    } else {
      match.passedBy.addToSet(req.user._id);
    }

    // Check if it's a mutual match
    let isMatch = false;
    if (match.likedBy.includes(req.user._id) && match.likedBy.includes(targetId)) {
      match.status = 'matched';
      match.matchedAt = new Date();

      // Store compatibility score at match time
      const [userA, userB] = await Promise.all([
        User.findById(req.user._id).select('matchingProfile'),
        User.findById(targetId).select('matchingProfile'),
      ]);
      const { score, sharedInterests, sharedValues } = calcCompatibility(userA, userB);
      match.compatibilityScore = score;
      match.sharedInterests = sharedInterests;
      match.sharedValues = sharedValues;

      // Create conversation for matched users
      const conversation = await Conversation.create({
        type: 'direct',
        participants: [req.user._id, targetId],
      });
      match.conversation = conversation._id;

      // Notify both users
      await Notification.create({ recipient: targetId, sender: req.user._id, type: 'match' });
      await Notification.create({ recipient: req.user._id, sender: targetId, type: 'match' });
      req.app.get('io').to(`user:${targetId}`).emit('match:new', { userId: req.user._id, type });
      req.app.get('io').to(`user:${req.user._id}`).emit('match:new', { userId: targetId, type });

      isMatch = true;
    }

    await match.save();
    res.json({ isMatch, match });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/matches - My matches
router.get('/', protect, async (req, res) => {
  try {
    const { type } = req.query;
    const query = { users: req.user._id, status: 'matched' };
    if (type) query.type = type;

    const matches = await Match.find(query)
      .populate('users', 'username displayName avatar bio headline')
      .populate('conversation', '_id')
      .sort({ matchedAt: -1 });

    res.json({ matches });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
