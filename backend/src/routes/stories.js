import express from 'express';
import { protect } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import Story from '../models/Story.js';
import User from '../models/User.js';

const router = express.Router();

// GET /api/stories/feed - Stories from following/friends
router.get('/feed', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('following friends');
    const storyUsers = [req.user._id, ...user.following, ...user.friends];

    const stories = await Story.find({
      author: { $in: storyUsers },
      expiresAt: { $gt: new Date() },
    })
      .populate('author', 'username displayName avatar')
      .sort({ createdAt: -1 });

    // Group by author
    const grouped = stories.reduce((acc, story) => {
      const authorId = story.author._id.toString();
      if (!acc[authorId]) {
        acc[authorId] = { author: story.author, stories: [] };
      }
      acc[authorId].stories.push(story);
      return acc;
    }, {});

    res.json({ stories: Object.values(grouped) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/stories - Create story
router.post('/', protect, upload.single('media'), async (req, res) => {
  try {
    const { text, bgColor, visibility } = req.body;

    if (!req.file && !bgColor) {
      return res.status(400).json({ error: 'Media or background color required' });
    }

    const item = {
      url: req.file ? getFileUrl(req, req.file.path) : '',
      type: req.file?.mimetype.startsWith('video/') ? 'video' : 'image',
      text,
      bgColor,
    };

    let story = await Story.findOne({
      author: req.user._id,
      expiresAt: { $gt: new Date() },
    });

    if (story) {
      story.items.push(item);
      await story.save();
    } else {
      story = await Story.create({
        author: req.user._id,
        items: [item],
        visibility: visibility || 'friends',
      });
    }

    await story.populate('author', 'username displayName avatar');
    res.status(201).json({ story });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/stories/:id/view
router.post('/:id/view', protect, async (req, res) => {
  try {
    const { itemIndex = 0 } = req.body;
    const story = await Story.findById(req.params.id);
    if (!story) return res.status(404).json({ error: 'Story not found' });

    const item = story.items[itemIndex];
    if (!item) return res.status(404).json({ error: 'Story item not found' });

    const alreadyViewed = item.views.some((v) => v.user.toString() === req.user._id.toString());
    if (!alreadyViewed) {
      item.views.push({ user: req.user._id, viewedAt: new Date() });
      await story.save();
    }

    res.json({ viewed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/stories/:id/react
router.post('/:id/react', protect, async (req, res) => {
  try {
    const { emoji, itemIndex = 0 } = req.body;
    const story = await Story.findById(req.params.id);
    if (!story) return res.status(404).json({ error: 'Story not found' });

    const item = story.items[itemIndex];
    const existing = item.reactions.find((r) => r.user.toString() === req.user._id.toString());
    if (existing) {
      existing.emoji = emoji;
    } else {
      item.reactions.push({ user: req.user._id, emoji });
    }
    await story.save();

    req.app.get('io').to(`user:${story.author}`).emit('story:reaction', {
      storyId: story._id,
      userId: req.user._id,
      emoji,
    });

    res.json({ reacted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/stories/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const story = await Story.findOneAndDelete({ _id: req.params.id, author: req.user._id });
    if (!story) return res.status(404).json({ error: 'Story not found' });
    res.json({ message: 'Story deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
