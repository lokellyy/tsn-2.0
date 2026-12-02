import express from 'express';
import { protect } from '../middleware/auth.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Notification from '../models/Notification.js';
import Event from '../models/Event.js';
import { startOfToday } from '../services/eventView.js';
import { canSeeLocation, distanceMeters, locationStatus } from '../services/location.js';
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

// Builds the database-backed signals for scoring each candidate against `me`:
// shared public events (both going, from today on), mutual friends, and distance.
// Distance is only used when the candidate's spot is visible to me under their
// location settings and I'm sharing a fresh spot too.
async function matchContexts(me, candidates) {
  const myEvents = await Event.find({
    startDate: { $gte: startOfToday() },
    isCancelled: false,
    visibility: 'public',
    attendees: { $elemMatch: { user: me._id, status: 'going' } },
  }).select('title startDate attendees');

  const myFriends = new Set((me.friends || []).map(String));
  const mySpot = locationStatus(me).sharing ? me.sharedLocation?.coordinates : null;

  const contexts = new Map();
  for (const c of candidates) {
    const id = c._id.toString();
    const sharedEvents = myEvents
      .filter((e) => e.attendees.some((a) => a.status === 'going' && a.user.toString() === id))
      .map((e) => ({ _id: e._id, title: e.title, startDate: e.startDate }));
    const mutualFriends = (c.friends || []).filter((f) => myFriends.has(f.toString())).length;
    const theirSpot = c.sharedLocation?.coordinates;
    const distance = mySpot && theirSpot && canSeeLocation(c, me._id) ? distanceMeters(mySpot, theirSpot) : null;
    contexts.set(id, { sharedEvents, mutualFriends, distanceMeters: distance });
  }
  return contexts;
}

// Fields needed to score someone. Private ones (friends, location, privacy) are
// used on the server only and never sent back.
const SCORING_FIELDS = 'matchingProfile friends blocked privacy.location location.updatedAt sharedLocation';
// My own record also needs my exact location fields (for locationStatus).
const SELF_FIELDS = 'matchingProfile friends blocked privacy.location location sharedLocation';
const PUBLIC_FIELDS = ['_id', 'username', 'displayName', 'avatar', 'bio', 'dateOfBirth', 'headline'];

// GET /api/matches/candidates - Get swipe candidates
router.get('/candidates', protect, async (req, res) => {
  try {
    const { type = 'romantic' } = req.query;
    const currentUser = await User.findById(req.user._id).select(SELF_FIELDS);

    const swipedMatches = await Match.find({ users: req.user._id }).select('users');
    const swipedUserIds = swipedMatches.flatMap((m) => m.users.map((u) => u.toString())).filter((id) => id !== req.user._id.toString());

    const excluded = [req.user._id, ...swipedUserIds, ...(currentUser.blocked || [])];

    const candidates = await User.find({
      _id: { $nin: excluded },
      blocked: { $ne: req.user._id },
      'matchingProfile.questionnaireDone': true,
      'matchingProfile.lookingFor': { $in: [LOOKING_FOR_BY_TYPE[type] || type, 'all'] },
    })
      .select(`${PUBLIC_FIELDS.join(' ')} location.city ${SCORING_FIELDS}`)
      .limit(20);

    const contexts = await matchContexts(currentUser, candidates);

    const scoredCandidates = candidates.map((candidate) => {
      const context = contexts.get(candidate.id);
      const { score, breakdown, reasons, sharedInterests, sharedValues } = calcCompatibility(currentUser, candidate, context);
      const pub = Object.fromEntries(PUBLIC_FIELDS.map((f) => [f, candidate[f]]));
      return {
        ...pub,
        location: { city: candidate.location?.city },
        matchingProfile: { interests: candidate.matchingProfile?.interests || [], lookingFor: candidate.matchingProfile?.lookingFor },
        compatibilityScore: score,
        breakdown,
        reasons,
        sharedInterests,
        sharedValues,
        sharedEvents: context.sharedEvents,
      };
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
        User.findById(req.user._id).select(SELF_FIELDS),
        User.findById(targetId).select(SCORING_FIELDS),
      ]);
      const context = (await matchContexts(userA, [userB])).get(userB.id);
      const { score, sharedInterests, sharedValues, reasons } = calcCompatibility(userA, userB, context);
      match.compatibilityScore = score;
      match.sharedInterests = sharedInterests;
      match.sharedValues = sharedValues;
      match.reasons = reasons;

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
