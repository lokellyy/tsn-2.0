import mongoose from 'mongoose';

const storyItemSchema = new mongoose.Schema({
  url: { type: String, required: true },
  type: { type: String, enum: ['image', 'video'], required: true },
  duration: { type: Number, default: 5 }, // seconds to display
  text: String,
  textStyle: {
    color: String,
    fontSize: Number,
    fontFamily: String,
    position: { x: Number, y: Number },
  },
  sticker: String,
  bgColor: String,
  views: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, viewedAt: Date }],
  reactions: [
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      emoji: String,
      reactedAt: { type: Date, default: Date.now },
    },
  ],
});

const storySchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: [storyItemSchema],
    visibility: { type: String, enum: ['public', 'friends', 'close_friends'], default: 'friends' },
    closeFriends: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      index: { expires: 0 }, // TTL index - MongoDB will auto-delete
    },
  },
  { timestamps: true }
);

storySchema.index({ author: 1 });
storySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('Story', storySchema);
