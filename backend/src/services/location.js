// Location privacy rules. Kept free of Express so they are easy to unit-test.
//
// Each user has two settings (User.privacy.location):
//   visibility: 'off' | 'friends' | 'everyone'   (default 'off')
//   precision:  'exact' | 'approximate'          (approximate = ~500 m grid)
//
// Exact coordinates live in User.location and are never sent to other people.
// User.sharedLocation holds the point others may see (exact or snapped to the grid),
// and is what /users/nearby searches, so the exact point can't be probed by radius.
// A shared location expires LOCATION_TTL_HOURS after the last update.

export const LOCATION_TTL_HOURS = 4;
export const GRID_METERS = 500;
export const VISIBILITY = ['off', 'friends', 'everyone'];
export const PRECISION = ['exact', 'approximate'];

const METERS_PER_DEG_LAT = 111320;
const EARTH_RADIUS_M = 6378100;

const round6 = (n) => Math.round(n * 1e6) / 1e6;

export function isValidCoords(lng, lat) {
  return Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90;
}

// Snap a [lng, lat] point to the center of a grid cell about `meters` wide.
// The same input always gives the same output, so repeated reads can't be
// averaged to recover the real point.
export function snapToGrid([lng, lat], meters = GRID_METERS) {
  const latStep = meters / METERS_PER_DEG_LAT;
  const cellLat = Math.max(-89.9, Math.min(89.9, (Math.floor(lat / latStep) + 0.5) * latStep));
  // Longitude degrees shrink toward the poles; size cells by the row's center latitude.
  const lngStep = meters / (METERS_PER_DEG_LAT * Math.cos((cellLat * Math.PI) / 180));
  const cellLng = (Math.floor(lng / lngStep) + 0.5) * lngStep;
  return [round6(cellLng), round6(cellLat)];
}

export function sharedCoordinates(coords, precision) {
  return precision === 'exact' ? [round6(coords[0]), round6(coords[1])] : snapToGrid(coords);
}

export function locationCutoff(now = Date.now()) {
  return new Date(now - LOCATION_TTL_HOURS * 60 * 60 * 1000);
}

export function distanceMeters([lng1, lat1], [lng2, lat2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

export const radiusToRadians = (meters) => meters / EARTH_RADIUS_M;

// Mongo update for a fresh location from the user's device.
export function locationUpdate(coords, precision, { city, now = new Date() } = {}) {
  const set = {
    'location.type': 'Point',
    'location.coordinates': coords,
    'location.updatedAt': now,
    sharedLocation: { type: 'Point', coordinates: sharedCoordinates(coords, precision) },
  };
  if (city !== undefined) set['location.city'] = city;
  return { $set: set };
}

// Mongo update that forgets the user's position entirely.
export const clearLocationUpdate = () => ({
  $set: { 'location.coordinates': [0, 0] },
  $unset: { 'location.updatedAt': 1, sharedLocation: 1 },
});

// Can `viewer` see `target`'s shared location? `target` needs privacy, friends, blocked and location.updatedAt.
export function canSeeLocation(target, viewerId, now = Date.now()) {
  const visibility = target.privacy?.location?.visibility || 'off';
  const updatedAt = target.location?.updatedAt;
  if (visibility === 'off' || !updatedAt || updatedAt < locationCutoff(now)) return false;
  const id = viewerId.toString();
  if ((target.blocked || []).some((b) => b.toString() === id)) return false;
  if (visibility === 'everyone') return true;
  return (target.friends || []).some((f) => f.toString() === id);
}

// What the owner sees about their own sharing state.
export function locationStatus(user) {
  const settings = {
    visibility: user.privacy?.location?.visibility || 'off',
    precision: user.privacy?.location?.precision || 'approximate',
  };
  const updatedAt = user.location?.updatedAt;
  const live = settings.visibility !== 'off' && updatedAt && updatedAt >= locationCutoff();
  return {
    ...settings,
    sharing: Boolean(live),
    updatedAt: live ? updatedAt : null,
    expiresAt: live ? new Date(updatedAt.getTime() + LOCATION_TTL_HOURS * 3600 * 1000) : null,
  };
}
