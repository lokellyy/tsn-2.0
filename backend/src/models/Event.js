import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 200 },
    description: { type: String, maxlength: 2000 },
    coverImage: String,

    category: {
      type: String,
      enum: ['party', 'sports', 'music', 'food', 'culture', 'networking', 'education', 'other'],
      default: 'other',
    },

    startDate: { type: Date, required: true },
    endDate: Date,
    isAllDay: { type: Boolean, default: false },

    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
      address: String,
      city: String,
      venue: String,
    },

    // Who's going
    attendees: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        status: { type: String, enum: ['going', 'interested', 'not_going'], default: 'going' },
        respondedAt: { type: Date, default: Date.now },
      },
    ],

    maxAttendees: Number,

    visibility: { type: String, enum: ['public', 'friends', 'invite_only'], default: 'public' },
    invitedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    tags: [String],
    isOnline: { type: Boolean, default: false },
    onlineUrl: String,

    isCancelled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

eventSchema.index({ location: '2dsphere' });
eventSchema.index({ startDate: 1 });
eventSchema.index({ creator: 1 });
eventSchema.index({ tags: 1 });

export default mongoose.model('Event', eventSchema);
