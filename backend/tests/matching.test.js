import { describe, it, expect } from 'vitest';
import { calcCompatibility, QUESTIONNAIRE } from '../src/services/matching.js';
import User from '../src/models/User.js';

const allAnswers = (pick) => Object.fromEntries(QUESTIONNAIRE.map((q) => [q.id, pick(q)]));
const profile = (matchingProfile) => ({ matchingProfile });

describe('calcCompatibility', () => {
  it('gives 100 for identical answers, 5+ shared interests and 2+ shared values', () => {
    const p = profile({
      questionnaireAnswers: allAnswers((q) => q.options[0]),
      interests: ['a', 'b', 'c', 'd', 'e', 'f'],
      values: ['x', 'y', 'z'],
    });
    const { score, sharedInterests, sharedValues } = calcCompatibility(p, p);
    expect(score).toBe(100);
    expect(sharedInterests).toHaveLength(6);
    expect(sharedValues).toHaveLength(3);
  });

  it('weights questionnaire answers at 60 points', () => {
    const a = profile({ questionnaireAnswers: allAnswers((q) => q.options[0]) });
    const half = profile({
      questionnaireAnswers: allAnswers((q) => (Number(q.id.slice(1)) <= 6 ? q.options[0] : q.options[1])),
    });
    expect(calcCompatibility(a, half).score).toBe(30);
  });

  it('caps interests at 30 points and values at 10 points', () => {
    const a = profile({ questionnaireAnswers: { q1: 'x' }, interests: ['1', '2', '3', '4', '5', '6', '7'], values: ['v1', 'v2', 'v3'] });
    const b = profile({ questionnaireAnswers: { q1: 'y' }, interests: ['1', '2', '3', '4', '5', '6', '7'], values: ['v1', 'v2', 'v3'] });
    expect(calcCompatibility(a, b).score).toBe(40);
  });

  it('rescales interests and values to 100 when neither has answered the questionnaire', () => {
    const a = profile({ interests: ['1', '2', '3', '4', '5'], values: ['v1', 'v2'] });
    expect(calcCompatibility(a, a).score).toBe(100);
    const b = profile({ interests: ['1'], values: [] });
    // 1 shared interest = 6/30 of the 70 interest points
    expect(calcCompatibility(a, b).score).toBe(14);
  });

  it('returns 0 for users with nothing in common', () => {
    expect(calcCompatibility(profile({}), profile({})).score).toBe(0);
    expect(calcCompatibility({}, {}).score).toBe(0);
  });

  it('reads answers stored on real Mongoose documents (Map type)', () => {
    const answers = allAnswers((q) => q.options[2]);
    const a = new User({ matchingProfile: { questionnaireAnswers: answers } });
    const b = new User({ matchingProfile: { questionnaireAnswers: answers } });
    expect(calcCompatibility(a, b).score).toBe(60);
  });
});
