import express from 'express';
import { protect, optionalAuth } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import Reel from '../models/Reel.js';
import Notification from '../models/Notification.js';

const router = express.Router();

// GET /api/reels - Scrollable feed
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const reels = await Reel.find({ visibility: 'public' })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('author', 'username displayName avatar isVerified');

    res.json({ reels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reels/for-you - Algorithm-sorted reels
router.get('/for-you', protect, async (req, res) => {
  try {
    const { cursor } = req.query;
    const query = { visibility: 'public' };
    if (cursor) query._id = { $lt: cursor };

    const reels = await Reel.find(query)
      .sort({ createdAt: -1, views: -1 })
      .limit(10)
      .populate('author', 'username displayName avatar isVerified');

    res.json({ reels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reels - Upload reel
router.post(
  '/',
  protect,
  upload.fields([{ name: 'video', maxCount: 1 }, { name: 'thumbnail', maxCount: 1 }]),
  async (req, res) => {
    try {
      if (!req.files?.video) return res.status(400).json({ error: 'Video required' });

      const reel = await Reel.create({
        author: req.user._id,
        videoUrl: getFileUrl(req, req.files.video[0].path),
        thumbnailUrl: req.files?.thumbnail ? getFileUrl(req, req.files.thumbnail[0].path) : null,
        caption: req.body.caption || '',
        hashtags: req.body.hashtags ? JSON.parse(req.body.hashtags) : [],
        audio: req.body.audio ? JSON.parse(req.body.audio) : undefined,
      });

      await reel.populate('author', 'username displayName avatar');
      res.status(201).json({ reel });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/reels/:id/view
router.post('/:id/view', async (req, res) => {
  try {
    await Reel.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });
    res.json({ viewed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reels/:id/like
router.post('/:id/like', protect, async (req, res) => {
  try {
    const reel = await Reel.findById(req.params.id);
    if (!reel) return res.status(404).json({ error: 'Reel not found' });

    const liked = reel.likes.includes(req.user._id);
    if (liked) {
      reel.likes.pull(req.user._id);
    } else {
      reel.likes.push(req.user._id);
      if (reel.author.toString() !== req.user._id.toString()) {
        await Notification.create({
          recipient: reel.author,
          sender: req.user._id,
          type: 'reel_like',
          refModel: 'Reel',
          refId: reel._id,
        });
      }
    }
    await reel.save();
    res.json({ liked: !liked, count: reel.likes.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reels/:id/comment
router.post('/:id/comment', protect, async (req, res) => {
  try {
    const { text } = req.body;
    const reel = await Reel.findByIdAndUpdate(
      req.params.id,
      { $push: { comments: { author: req.user._id, text } } },
      { new: true }
    ).populate('comments.author', 'username displayName avatar');

    res.status(201).json({ comment: reel.comments[reel.comments.length - 1] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
