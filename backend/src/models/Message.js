import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Content type
    type: {
      type: String,
      enum: ['text', 'image', 'video', 'audio', 'voice', 'gif', 'sticker', 'file', 'call'],
      default: 'text',
    },

    text: String,
    mediaUrl: String,
    mediaType: String,
    mediaThumbnail: String,
    mediaDuration: Number, // for audio/video
    fileName: String,
    fileSize: Number,

    // Call info
    callData: {
      callType: { type: String, enum: ['voice', 'video'] },
      duration: Number,
      status: { type: String, enum: ['missed', 'answered', 'declined'] },
    },

    // Reactions
    reactions: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        emoji: String,
        reactedAt: { type: Date, default: Date.now },
      },
    ],

    // Reply to another message
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Message' },

    // Read by (for group chats)
    readBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        readAt: { type: Date, default: Date.now },
      },
    ],

    // Snap-style: only visible once
    viewOnce: { type: Boolean, default: false },
    viewedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // Scheduled deletion
    deleteAt: Date,
    deletedFor: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isDeleted: { type: Boolean, default: false },

    isEdited: { type: Boolean, default: false },
    editedAt: Date,
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });
messageSchema.index({ deleteAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Message', messageSchema);
