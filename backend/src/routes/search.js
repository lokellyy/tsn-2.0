import express from 'express';
import { optionalAuth } from '../middleware/auth.js';
import User from '../models/User.js';
import Post from '../models/Post.js';
import Reel from '../models/Reel.js';
import Event from '../models/Event.js';

const router = express.Router();

// GET /api/search?q=query&type=all|people|posts|events|reels
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { q, type = 'all', page = 1, limit = 20 } = req.query;
    if (!q || q.trim().length < 1) return res.json({ results: {} });

    const searchRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const results = {};

    if (type === 'all' || type === 'people') {
      results.people = await User.find({
        $or: [
          { username: searchRegex },
          { displayName: searchRegex },
          { bio: searchRegex },
          { headline: searchRegex },
        ],
      })
        .select('username displayName avatar bio headline isVerified')
        .limit(10);
    }

    if (type === 'all' || type === 'posts') {
      results.posts = await Post.find({
        $or: [{ caption: searchRegex }, { text: searchRegex }, { hashtags: q.toLowerCase() }],
        visibility: 'public',
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('author', 'username displayName avatar');
    }

    if (type === 'all' || type === 'events') {
      results.events = await Event.find({
        $or: [{ title: searchRegex }, { description: searchRegex }, { tags: q.toLowerCase() }],
        visibility: 'public',
        startDate: { $gte: new Date() },
      })
        .sort({ startDate: 1 })
        .limit(10)
        .populate('creator', 'username displayName avatar');
    }

    if (type === 'all' || type === 'reels') {
      results.reels = await Reel.find({
        $or: [{ caption: searchRegex }, { hashtags: q.toLowerCase() }],
        visibility: 'public',
      })
        .sort({ views: -1 })
        .limit(10)
        .populate('author', 'username displayName avatar');
    }

    res.json({ results, query: q });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/search/trending - Trending hashtags and content
router.get('/trending', async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Trending hashtags from posts
    const trendingHashtags = await Post.aggregate([
      { $match: { createdAt: { $gte: oneDayAgo }, hashtags: { $exists: true, $ne: [] } } },
      { $unwind: '$hashtags' },
      { $group: { _id: '$hashtags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);

    // Trending posts (most likes in last 24h)
    const trendingPosts = await Post.find({
      createdAt: { $gte: oneDayAgo },
      visibility: 'public',
    })
      .sort({ 'likes': -1 })
      .limit(10)
      .populate('author', 'username displayName avatar');

    // Trending reels
    const trendingReels = await Reel.find({ createdAt: { $gte: oneDayAgo }, visibility: 'public' })
      .sort({ views: -1 })
      .limit(10)
      .populate('author', 'username displayName avatar');

    res.json({ trendingHashtags, trendingPosts, trendingReels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
