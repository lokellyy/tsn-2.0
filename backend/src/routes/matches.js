import express from 'express';
import { protect } from '../middleware/auth.js';
import Match from '../models/Match.js';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Notification from '../models/Notification.js';

const router = express.Router();

const QUESTIONNAIRE = [
  { id: 'q1', question: 'How do you spend your ideal weekend?', options: ['Outdoors & adventure', 'Social gatherings', 'Relaxing at home', 'Creative projects'] },
  { id: 'q2', question: 'What best describes your personality?', options: ['Total introvert', 'Mostly extrovert', 'Ambivert', 'Depends on the day'] },
  { id: 'q3', question: "What's most important to you in a relationship?", options: ['Deep conversations', 'Shared adventures', 'Emotional support', 'Independence & trust'] },
  { id: 'q4', question: 'How do you handle conflict?', options: ['Talk it out immediately', 'Take space then discuss', 'Write it out first', 'I avoid confrontation'] },
  { id: 'q5', question: 'Where are you at with kids?', options: ['Want them someday', 'Already have them', "Don't want them", 'Still deciding'] },
  { id: 'q6', question: 'How important is physical affection?', options: ['Very important', 'Somewhat important', 'Not a big deal', 'Prefer emotional closeness'] },
  { id: 'q7', question: 'Your relationship with your career is...', options: ['Career is my priority', 'Work to live, not live to work', 'Balance is everything', 'Still figuring it out'] },
  { id: 'q8', question: 'What role does humor play for you?', options: ['Essential — must make me laugh', 'Nice to have', 'Not a priority', 'I prefer wit over jokes'] },
  { id: 'q9', question: "How do you feel about long-distance?", options: ['Open to it', 'Only if temporary', 'Prefer someone local', 'Absolutely not'] },
  { id: 'q10', question: "What's your love language?", options: ['Words of affirmation', 'Quality time', 'Physical touch', 'Acts of service'] },
  { id: 'q11', question: 'How do you feel about pets?', options: ['Love them — have some!', 'Love them but none right now', 'Allergic or not a fan', 'Indifferent'] },
  { id: 'q12', question: 'Do political & social values matter in a partner?', options: ['Must be aligned', 'Somewhat important', 'Open-minded about differences', "Doesn't factor in"] },
];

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

// Compatibility scoring (0–100)
// • Questionnaire answers : 60 pts  (5 pts per matched answer, 12 questions)
// • Shared interests       : 30 pts  (6 pts each, capped at 5 matches)
// • Shared values          : 10 pts  (5 pts each, capped at 2 matches)
function calcCompatibility(userA, userB) {
  const answersA = userA.matchingProfile?.questionnaireAnswers || {};
  const answersB = userB.matchingProfile?.questionnaireAnswers || {};

  const questionIds = QUESTIONNAIRE.map((q) => q.id);
  const bothAnswered = questionIds.some((id) => answersA[id] && answersB[id]);

  let questionScore = 0;
  if (bothAnswered) {
    const matched = questionIds.filter((id) => answersA[id] && answersA[id] === answersB[id]).length;
    questionScore = (matched / questionIds.length) * 60;
  }

  const interestsA = userA.matchingProfile?.interests || [];
  const interestsB = userB.matchingProfile?.interests || [];
  const sharedInterests = interestsA.filter((i) => interestsB.includes(i));
  const interestScore = Math.min(5, sharedInterests.length) * 6;

  const valuesA = userA.matchingProfile?.values || [];
  const valuesB = userB.matchingProfile?.values || [];
  const sharedValues = valuesA.filter((v) => valuesB.includes(v));
  const valueScore = Math.min(2, sharedValues.length) * 5;

  // If no questionnaire data at all, redistribute weight to interests + values
  let total;
  if (!bothAnswered) {
    const maxAlt = interestScore / 30 * 70 + valueScore / 10 * 30;
    total = Math.round(maxAlt);
  } else {
    total = Math.round(questionScore + interestScore + valueScore);
  }

  return { score: Math.min(100, total), sharedInterests, sharedValues };
}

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
      'matchingProfile.lookingFor': { $in: [type, 'all'] },
    })
      .select('username displayName avatar bio dateOfBirth headline matchingProfile location.city')
      .limit(20);

    const scoredCandidates = candidates.map((candidate) => {
      const { score, sharedInterests, sharedValues } = calcCompatibility(currentUser, candidate);
      return { ...candidate.toObject(), compatibilityScore: score, sharedInterests, sharedValues };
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
