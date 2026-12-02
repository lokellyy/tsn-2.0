import mongoose from 'mongoose';

// One friend inviting another to an event. Accepting ("going") also adds the
// invitee to the event's attendees.
const eventInviteSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'going', 'declined'], default: 'pending' },
  },
  { timestamps: true }
);

// A person gets at most one invite per event, whoever sends it first.
eventInviteSchema.index({ event: 1, to: 1 }, { unique: true });
eventInviteSchema.index({ to: 1, status: 1 });

export default mongoose.model('EventInvite', eventInviteSchema);
