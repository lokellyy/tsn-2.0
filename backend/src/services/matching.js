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

// Compatibility scoring (0–100)
// • Questionnaire answers : 60 pts  (5 pts per matched answer, 12 questions)
// • Shared interests       : 30 pts  (6 pts each, capped at 5 matches)
// • Shared values          : 10 pts  (5 pts each, capped at 2 matches)
// Answers are stored as a Mongoose Map; plain objects are accepted too.
const toPlainAnswers = (answers) => (answers instanceof Map ? Object.fromEntries(answers) : answers || {});

export function calcCompatibility(userA, userB) {
  const answersA = toPlainAnswers(userA.matchingProfile?.questionnaireAnswers);
  const answersB = toPlainAnswers(userB.matchingProfile?.questionnaireAnswers);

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
