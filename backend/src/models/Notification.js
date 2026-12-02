import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    type: {
      type: String,
      enum: [
        'like', 'comment', 'reply', 'follow', 'friend_request', 'friend_accept',
        'mention', 'repost', 'story_view', 'story_reaction', 'match', 'message',
        'event_invite', 'event_reminder', 'reel_like', 'reel_comment',
      ],
      required: true,
    },

    // Reference to the relevant content
    refModel: { type: String, enum: ['Post', 'Reel', 'Story', 'Event', 'Match', 'Message'] },
    refId: { type: mongoose.Schema.Types.ObjectId },

    text: String,
    isRead: { type: Boolean, default: false },
    readAt: Date,
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
