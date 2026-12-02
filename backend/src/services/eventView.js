// What a viewer may see about an event's attendees. Everyone gets the counts;
// names and avatars only for the viewer's friends, the host and the viewer.

const idOf = (attendee) => (attendee.user?._id || attendee.user)?.toString();

export function presentEvent(event, viewer) {
  const e = typeof event.toObject === 'function' ? event.toObject() : { ...event };
  const attendees = e.attendees || [];
  const viewerId = viewer?._id?.toString();
  const friendIds = new Set((viewer?.friends || []).map((f) => (f._id || f).toString()));
  const hostId = (e.creator?._id || e.creator)?.toString();

  const visible = attendees.filter((a) => {
    const id = idOf(a);
    return a.status !== 'not_going' && id && (id === viewerId || id === hostId || friendIds.has(id));
  });

  return {
    ...e,
    attendees: visible,
    goingCount: attendees.filter((a) => a.status === 'going').length,
    interestedCount: attendees.filter((a) => a.status === 'interested').length,
    friendsGoing: visible.filter((a) => a.status === 'going' && friendIds.has(idOf(a))).map((a) => a.user),
    myStatus: attendees.find((a) => idOf(a) === viewerId)?.status || null,
  };
}

export const presentEvents = (events, viewer) => events.map((e) => presentEvent(e, viewer));

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
