// Applies my RSVP change to an event from the API without refetching.
export function applyRsvp(event, status, user) {
  const prev = event.myStatus || null;
  const next = status || null;
  const delta = (s) => (next === s ? 1 : 0) - (prev === s ? 1 : 0);
  const others = (event.attendees || []).filter((a) => (a.user?._id || a.user) !== user?._id);
  return {
    ...event,
    myStatus: next,
    goingCount: Math.max(0, (event.goingCount || 0) + delta('going')),
    interestedCount: Math.max(0, (event.interestedCount || 0) + delta('interested')),
    attendees: next ? [...others, { user: { _id: user._id, avatar: user.avatar, displayName: user.displayName }, status: next }] : others,
  };
}

export const canInvite = (event, user) =>
  ['going', 'interested'].includes(event.myStatus) || (event.creator?._id || event.creator) === user?._id;
