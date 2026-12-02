import { describe, it, expect } from 'vitest';
import {
  snapToGrid, sharedCoordinates, distanceMeters, canSeeLocation, locationCutoff, LOCATION_TTL_HOURS,
} from '../src/services/location.js';

describe('snapToGrid', () => {
  it('moves a point by at most about half a cell diagonal (~355 m)', () => {
    for (const p of [[-73.9857, 40.7484], [-0.1276, 51.5072], [151.2093, -33.8688], [-86.2379, 41.7056]]) {
      const d = distanceMeters(p, snapToGrid(p));
      expect(d).toBeLessThanOrEqual(360);
    }
  });

  it('is stable: nearby points in the same cell give the same answer', () => {
    const a = snapToGrid([-73.98571, 40.74841]);
    expect(snapToGrid([-73.98571, 40.74841])).toEqual(a);
    expect(snapToGrid([-73.98572, 40.74842])).toEqual(a);
  });

  it('puts points about a kilometer apart in different cells', () => {
    expect(snapToGrid([-73.9857, 40.7484])).not.toEqual(snapToGrid([-73.9857, 40.7574]));
  });
});

describe('sharedCoordinates', () => {
  it('keeps exact points and snaps approximate ones', () => {
    const p = [-73.985712, 40.748417];
    expect(sharedCoordinates(p, 'exact')).toEqual(p);
    expect(sharedCoordinates(p, 'approximate')).toEqual(snapToGrid(p));
  });
});

describe('canSeeLocation', () => {
  const viewer = 'viewer1';
  const fresh = new Date();
  const target = (visibility, extra = {}) => ({
    privacy: { location: { visibility } },
    location: { updatedAt: fresh },
    friends: [],
    blocked: [],
    ...extra,
  });

  it('follows the visibility setting', () => {
    expect(canSeeLocation(target('off'), viewer)).toBe(false);
    expect(canSeeLocation(target('everyone'), viewer)).toBe(true);
    expect(canSeeLocation(target('friends'), viewer)).toBe(false);
    expect(canSeeLocation(target('friends', { friends: [viewer] }), viewer)).toBe(true);
  });

  it('hides people who blocked the viewer', () => {
    expect(canSeeLocation(target('everyone', { blocked: [viewer] }), viewer)).toBe(false);
  });

  it(`expires after ${LOCATION_TTL_HOURS} hours`, () => {
    const stale = new Date(locationCutoff().getTime() - 1000);
    expect(canSeeLocation(target('everyone', { location: { updatedAt: stale } }), viewer)).toBe(false);
    expect(canSeeLocation(target('everyone', { location: {} }), viewer)).toBe(false);
  });
});
