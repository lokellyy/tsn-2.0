import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, maxlength: 1000 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    replies: [
      {
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        text: { type: String, maxlength: 500 },
        likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Type: 'post' (image/text), 'tweet' (short text), 'article'
    type: { type: String, enum: ['post', 'tweet', 'article'], default: 'post' },

    caption: { type: String, maxlength: 2200, default: '' },
    text: { type: String, maxlength: 280 }, // For tweets
    articleBody: { type: String }, // For articles

    media: [
      {
        url: String,
        type: { type: String, enum: ['image', 'video', 'gif'] },
        thumbnail: String,
        width: Number,
        height: Number,
        duration: Number, // for video
      },
    ],

    hashtags: [String],
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [commentSchema],
    reposts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    bookmarks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // Location tagging
    location: {
      name: String,
      coordinates: { type: [Number], index: '2dsphere' },
    },

    visibility: { type: String, enum: ['public', 'friends', 'private'], default: 'public' },

    // For repost tracking
    originalPost: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
    isRepost: { type: Boolean, default: false },
  },
  { timestamps: true }
);

postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ hashtags: 1 });
postSchema.index({ createdAt: -1 });

export default mongoose.model('Post', postSchema);
