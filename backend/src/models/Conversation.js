import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['direct', 'group'], default: 'direct' },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],

    // Group chat fields
    name: String,
    avatar: String,
    admins: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    description: String,

    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },
    lastMessageAt: { type: Date, default: Date.now },

    // Snapchat-like: messages auto-delete after viewing
    disappearingMessages: { type: Boolean, default: false },
    disappearAfter: { type: Number, default: 0 }, // seconds, 0 = disabled

    // Read receipts per user
    readBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        readAt: Date,
      },
    ],

    // Muted by users
    mutedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });

export default mongoose.model('Conversation', conversationSchema);
