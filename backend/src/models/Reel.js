import mongoose from 'mongoose';

const reelSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    videoUrl: { type: String, required: true },
    thumbnailUrl: String,
    caption: { type: String, maxlength: 2200, default: '' },
    audio: {
      name: String,
      artist: String,
      originalAudio: { type: Boolean, default: true },
    },
    hashtags: [String],
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    duration: Number, // seconds
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [
      {
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: { type: String, maxlength: 500 },
        likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        createdAt: { type: Date, default: Date.now },
      },
    ],
    views: { type: Number, default: 0 },
    shares: { type: Number, default: 0 },
    visibility: { type: String, enum: ['public', 'friends', 'private'], default: 'public' },
  },
  { timestamps: true }
);

reelSchema.index({ author: 1, createdAt: -1 });
reelSchema.index({ hashtags: 1 });
reelSchema.index({ createdAt: -1 });

export default mongoose.model('Reel', reelSchema);
