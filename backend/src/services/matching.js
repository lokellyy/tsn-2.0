// Matching logic, kept free of Express and the database so it is easy to unit-test.

export const QUESTIONNAIRE = [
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

// The Match page uses match types; user profiles store what they are "looking for".
// This maps one to the other so a "romantic" search finds people looking for "dating".
export const LOOKING_FOR_BY_TYPE = {
  romantic: 'dating',
  friendship: 'friends',
  professional: 'professional',
};

// Compatibility scoring (0-100). Each signal has a fixed maximum so the score
// is explainable: the breakdown lists points earned out of each maximum.
export const WEIGHTS = {
  questionnaire: 40, // share of the 12 answers that match
  interests: 20, // 4 pts per shared interest, up to 5
  values: 10, // 5 pts per shared value, up to 2
  events: 15, // 10 pts for one public event you're both going to, 15 for two or more
  friends: 10, // 2 pts per mutual friend, up to 5
  distance: 5, // only when their spot is visible to you and you're sharing too
};

// Distance bands, nearest first: [max meters, points, label]
const DISTANCE_BANDS = [
  [1000, 5, 'Under 1 km away'],
  [3000, 4, 'Under 3 km away'],
  [10000, 2, 'Under 10 km away'],
];

// Answers are stored as a Mongoose Map; plain objects are accepted too.
const toPlainAnswers = (answers) => (answers instanceof Map ? Object.fromEntries(answers) : answers || {});

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Scores userB for userA.
 * context (all optional, computed by the route from the database):
 *   sharedEvents:   [{ _id, title }] public events both are going to
 *   mutualFriends:  number of mutual friends
 *   distanceMeters: distance between their shared spots, or null when not allowed
 * Returns { score, breakdown, reasons, sharedInterests, sharedValues }.
 */
export function calcCompatibility(userA, userB, context = {}) {
  const { sharedEvents = [], mutualFriends = 0, distanceMeters = null } = context;
  const answersA = toPlainAnswers(userA.matchingProfile?.questionnaireAnswers);
  const answersB = toPlainAnswers(userB.matchingProfile?.questionnaireAnswers);

  const questionIds = QUESTIONNAIRE.map((q) => q.id);
  const bothAnswered = questionIds.some((id) => answersA[id] && answersB[id]);
  const sameAnswers = questionIds.filter((id) => answersA[id] && answersA[id] === answersB[id]).length;

  const interestsB = userB.matchingProfile?.interests || [];
  const sharedInterests = (userA.matchingProfile?.interests || []).filter((i) => interestsB.includes(i));
  const valuesB = userB.matchingProfile?.values || [];
  const sharedValues = (userA.matchingProfile?.values || []).filter((v) => valuesB.includes(v));

  let interestPoints = Math.min(5, sharedInterests.length) * 4;
  let valuePoints = Math.min(2, sharedValues.length) * 5;
  let interestMax = WEIGHTS.interests;
  let valueMax = WEIGHTS.values;
  // Without questionnaire answers, interests and values carry the questionnaire's weight too.
  if (!bothAnswered) {
    const scale = (WEIGHTS.questionnaire + WEIGHTS.interests + WEIGHTS.values) / (WEIGHTS.interests + WEIGHTS.values);
    interestPoints *= scale;
    valuePoints *= scale;
    interestMax *= scale;
    valueMax *= scale;
  }

  const band = distanceMeters == null ? null : DISTANCE_BANDS.find(([max]) => distanceMeters <= max);

  const breakdown = [
    bothAnswered && {
      key: 'questionnaire', label: 'Questionnaire', max: WEIGHTS.questionnaire,
      points: (sameAnswers / questionIds.length) * WEIGHTS.questionnaire,
      detail: `${sameAnswers}/${questionIds.length} same answers`,
    },
    { key: 'interests', label: 'Interests', max: interestMax, points: interestPoints, detail: plural(sharedInterests.length, 'shared interest') },
    { key: 'values', label: 'Values', max: valueMax, points: valuePoints, detail: plural(sharedValues.length, 'shared value') },
    {
      key: 'events', label: 'Events', max: WEIGHTS.events,
      points: sharedEvents.length >= 2 ? 15 : sharedEvents.length === 1 ? 10 : 0,
      detail: sharedEvents.length ? `Both going to ${sharedEvents[0].title}${sharedEvents.length > 1 ? ` and ${sharedEvents.length - 1} more` : ''}` : 'No shared events',
    },
    { key: 'friends', label: 'Mutual friends', max: WEIGHTS.friends, points: Math.min(5, mutualFriends) * 2, detail: plural(mutualFriends, 'mutual friend') },
    { key: 'distance', label: 'Distance', max: WEIGHTS.distance, points: band ? band[1] : 0, detail: band ? band[2] : 'Not sharing location' },
  ]
    .filter(Boolean)
    .map((b) => ({ ...b, points: Math.round(b.points * 10) / 10, max: Math.round(b.max * 10) / 10 }));

  const total = breakdown.reduce((sum, b) => sum + b.points, 0);

  // Plain-language reasons, most "tonight" first, only for signals that scored.
  const order = ['events', 'friends', 'questionnaire', 'interests', 'distance', 'values'];
  const reasons = order
    .map((key) => breakdown.find((b) => b.key === key))
    .filter((b) => b && b.points > 0)
    .map((b) => (b.key === 'interests' && sharedInterests.length <= 2 ? `Both into ${sharedInterests.join(' and ')}` : b.detail))
    .slice(0, 3);

  return { score: Math.min(100, Math.round(total)), breakdown, reasons, sharedInterests, sharedValues };
}
