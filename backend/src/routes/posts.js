import express from 'express';
import { protect, optionalAuth } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import Post from '../models/Post.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';

const router = express.Router();

// GET /api/posts/feed - Main content feed
router.get('/feed', protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const user = await User.findById(req.user._id).select('following friends');

    const feedUsers = [...new Set([req.user._id, ...user.following, ...user.friends])];
    const isPersonalized = user.following.length > 0 || user.friends.length > 0;

    let query;
    if (isPersonalized) {
      query = { author: { $in: feedUsers }, visibility: { $in: ['public', 'friends'] } };
    } else {
      // New user with no connections — show trending public posts
      query = { visibility: 'public', type: { $ne: 'tweet' } };
    }

    const posts = await Post.find(query)
      .sort(isPersonalized ? { createdAt: -1 } : { 'likes.length': -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('author', 'username displayName avatar isVerified')
      .populate('comments.author', 'username displayName avatar')
      .populate('originalPost', 'author caption media');

    const total = await Post.countDocuments(query);

    res.json({ posts, page: parseInt(page), totalPages: Math.ceil(total / limit), isPersonalized });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/tweets - Twitter-like feed
router.get('/tweets', protect, async (req, res) => {
  try {
    const { page = 1, limit = 30 } = req.query;
    const user = await User.findById(req.user._id).select('following');
    const hasConnections = user.following.length > 0;

    const query = hasConnections
      ? { author: { $in: [req.user._id, ...user.following] }, type: 'tweet' }
      : { type: 'tweet', visibility: 'public' };

    const tweets = await Post.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('author', 'username displayName avatar isVerified');

    res.json({ tweets });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/posts - Create post
router.post('/', protect, upload.array('media', 10), async (req, res) => {
  try {
    const { caption, type = 'post', text, hashtags, visibility } = req.body;

    const media = (req.files || []).map((f) => ({
      url: getFileUrl(req, f.path),
      type: f.mimetype.startsWith('video/') ? 'video' : 'image',
    }));

    const post = await Post.create({
      author: req.user._id,
      type,
      caption,
      text,
      media,
      hashtags: hashtags ? JSON.parse(hashtags) : [],
      visibility: visibility || 'public',
    });

    await post.populate('author', 'username displayName avatar isVerified');

    // Notify followers
    const author = await User.findById(req.user._id).select('followers');
    const io = req.app.get('io');
    for (const followerId of author.followers.slice(0, 50)) {
      io.to(`user:${followerId}`).emit('feed:new_post', post);
    }

    res.status(201).json({ post });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/:id
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id)
      .populate('author', 'username displayName avatar isVerified')
      .populate('comments.author', 'username displayName avatar')
      .populate('comments.replies.author', 'username displayName avatar');

    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json({ post });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/posts/:id/like
router.post('/:id/like', protect, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const liked = post.likes.includes(req.user._id);
    if (liked) {
      post.likes.pull(req.user._id);
    } else {
      post.likes.push(req.user._id);
      if (post.author.toString() !== req.user._id.toString()) {
        await Notification.create({
          recipient: post.author,
          sender: req.user._id,
          type: 'like',
          refModel: 'Post',
          refId: post._id,
        });
        req.app.get('io').to(`user:${post.author}`).emit('notification:new', { type: 'like' });
      }
    }
    await post.save();
    res.json({ liked: !liked, count: post.likes.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/posts/:id/comment
router.post('/:id/comment', protect, async (req, res) => {
  try {
    const { text } = req.body;
    const post = await Post.findByIdAndUpdate(
      req.params.id,
      { $push: { comments: { author: req.user._id, text } } },
      { new: true }
    ).populate('comments.author', 'username displayName avatar');

    const newComment = post.comments[post.comments.length - 1];

    if (post.author.toString() !== req.user._id.toString()) {
      await Notification.create({
        recipient: post.author,
        sender: req.user._id,
        type: 'comment',
        refModel: 'Post',
        refId: post._id,
        text: text.substring(0, 100),
      });
      req.app.get('io').to(`user:${post.author}`).emit('notification:new', { type: 'comment' });
    }

    res.status(201).json({ comment: newComment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/posts/:id/repost
router.post('/:id/repost', protect, async (req, res) => {
  try {
    const original = await Post.findById(req.params.id);
    if (!original) return res.status(404).json({ error: 'Post not found' });

    const repost = await Post.create({
      author: req.user._id,
      type: original.type,
      caption: req.body.caption || '',
      originalPost: original._id,
      isRepost: true,
    });

    original.reposts.push(req.user._id);
    await original.save();

    res.status(201).json({ repost });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/posts/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const post = await Post.findOne({ _id: req.params.id, author: req.user._id });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    await post.deleteOne();
    res.json({ message: 'Post deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/posts/hashtag/:tag - Posts by hashtag
router.get('/hashtag/:tag', optionalAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const tag = req.params.tag.toLowerCase().replace(/^#/, '');

    const posts = await Post.find({
      hashtags: tag,
      visibility: 'public',
    })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('author', 'username displayName avatar isVerified')
      .populate('comments.author', 'username displayName avatar');

    const total = await Post.countDocuments({ hashtags: tag, visibility: 'public' });

    res.json({ posts, tag, total, page: parseInt(page), totalPages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
