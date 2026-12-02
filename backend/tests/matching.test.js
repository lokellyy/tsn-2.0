import { describe, it, expect } from 'vitest';
import { calcCompatibility, QUESTIONNAIRE, WEIGHTS } from '../src/services/matching.js';
import User from '../src/models/User.js';

const allAnswers = (pick) => Object.fromEntries(QUESTIONNAIRE.map((q) => [q.id, pick(q)]));
const profile = (matchingProfile) => ({ matchingProfile });
const points = (result, key) => result.breakdown.find((b) => b.key === key)?.points;

const full = profile({
  questionnaireAnswers: allAnswers((q) => q.options[0]),
  interests: ['a', 'b', 'c', 'd', 'e', 'f'],
  values: ['x', 'y', 'z'],
});

describe('calcCompatibility', () => {
  it('weights add up to 100', () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it('gives 100 when every signal is maxed', () => {
    const r = calcCompatibility(full, full, {
      sharedEvents: [{ title: 'A' }, { title: 'B' }],
      mutualFriends: 7,
      distanceMeters: 400,
    });
    expect(r.score).toBe(100);
    expect(r.breakdown.every((b) => b.points === b.max)).toBe(true);
  });

  it('gives 70 for a perfect profile with no tonight signals', () => {
    expect(calcCompatibility(full, full).score).toBe(70);
  });

  it('weights questionnaire answers at 40 points', () => {
    const a = profile({ questionnaireAnswers: allAnswers((q) => q.options[0]) });
    const half = profile({
      questionnaireAnswers: allAnswers((q) => (Number(q.id.slice(1)) <= 6 ? q.options[0] : q.options[1])),
    });
    const r = calcCompatibility(a, half);
    expect(points(r, 'questionnaire')).toBe(20);
    expect(r.score).toBe(20);
    expect(r.reasons).toContain('6/12 same answers');
  });

  it('caps interests at 20 and values at 10', () => {
    const a = profile({ questionnaireAnswers: { q1: 'x' }, interests: ['1', '2', '3', '4', '5', '6', '7'], values: ['v1', 'v2', 'v3'] });
    const b = profile({ questionnaireAnswers: { q1: 'y' }, interests: ['1', '2', '3', '4', '5', '6', '7'], values: ['v1', 'v2', 'v3'] });
    const r = calcCompatibility(a, b);
    expect(points(r, 'interests')).toBe(20);
    expect(points(r, 'values')).toBe(10);
    expect(r.score).toBe(30);
  });

  it('lets interests and values carry the questionnaire weight when neither answered', () => {
    const a = profile({ interests: ['1', '2', '3', '4', '5'], values: ['v1', 'v2'] });
    const r = calcCompatibility(a, a);
    expect(r.score).toBe(70);
    expect(r.breakdown.find((b) => b.key === 'questionnaire')).toBeUndefined();
  });

  it('scores shared events, mutual friends and distance bands', () => {
    const none = profile({});
    expect(points(calcCompatibility(none, none, { sharedEvents: [{ title: 'Rooftop' }] }), 'events')).toBe(10);
    expect(points(calcCompatibility(none, none, { sharedEvents: [{}, {}, {}] }), 'events')).toBe(15);
    expect(points(calcCompatibility(none, none, { mutualFriends: 3 }), 'friends')).toBe(6);
    expect(points(calcCompatibility(none, none, { distanceMeters: 2500 }), 'distance')).toBe(4);
    expect(points(calcCompatibility(none, none, { distanceMeters: 9000 }), 'distance')).toBe(2);
    expect(points(calcCompatibility(none, none, { distanceMeters: 20000 }), 'distance')).toBe(0);
    expect(points(calcCompatibility(none, none, { distanceMeters: null }), 'distance')).toBe(0);
  });

  it('explains the match with up to 3 reasons, tonight signals first', () => {
    const a = profile({ interests: ['Music', 'Art'] });
    const r = calcCompatibility(a, a, { sharedEvents: [{ title: 'Rooftop Party' }], mutualFriends: 2, distanceMeters: 800 });
    expect(r.reasons).toEqual(['Both going to Rooftop Party', '2 mutual friends', 'Both into Music and Art']);
  });

  it('gives no reasons when nothing matches', () => {
    const r = calcCompatibility(profile({}), profile({}));
    expect(r.score).toBe(0);
    expect(r.reasons).toEqual([]);
    expect(calcCompatibility({}, {}).score).toBe(0);
  });

  it('reads answers stored on real Mongoose documents (Map type)', () => {
    const answers = allAnswers((q) => q.options[2]);
    const a = new User({ matchingProfile: { questionnaireAnswers: answers } });
    const b = new User({ matchingProfile: { questionnaireAnswers: answers } });
    expect(calcCompatibility(a, b).score).toBe(40);
  });
});
