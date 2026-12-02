import express from 'express';
import { protect } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';

const router = express.Router();

// GET /api/messages/conversations - List all conversations
router.get('/conversations', protect, async (req, res) => {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
      isActive: true,
    })
      .sort({ lastMessageAt: -1 })
      .populate('participants', 'username displayName avatar isOnline lastActive')
      .populate({
        path: 'lastMessage',
        select: 'text type createdAt sender mediaUrl',
        populate: { path: 'sender', select: 'username displayName' },
      });

    res.json({ conversations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/messages/conversations - Create or get DM conversation
router.post('/conversations', protect, async (req, res) => {
  try {
    const { participantId, isGroup, name, participantIds } = req.body;

    if (isGroup) {
      const allParticipants = [req.user._id, ...participantIds];
      const conversation = await Conversation.create({
        type: 'group',
        participants: allParticipants,
        name,
        admins: [req.user._id],
      });
      await conversation.populate('participants', 'username displayName avatar');
      return res.status(201).json({ conversation });
    }

    // Find or create 1:1 conversation
    let conversation = await Conversation.findOne({
      type: 'direct',
      participants: { $all: [req.user._id, participantId], $size: 2 },
    }).populate('participants', 'username displayName avatar isOnline');

    if (!conversation) {
      conversation = await Conversation.create({
        type: 'direct',
        participants: [req.user._id, participantId],
      });
      await conversation.populate('participants', 'username displayName avatar isOnline');
    }

    res.json({ conversation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/messages/conversations/:id/messages
router.get('/conversations/:id/messages', protect, async (req, res) => {
  try {
    const { before, limit = 30 } = req.query;
    const query = {
      conversation: req.params.id,
      deletedFor: { $ne: req.user._id },
      isDeleted: false,
    };
    if (before) query._id = { $lt: before };

    const messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('sender', 'username displayName avatar')
      .populate('replyTo', 'text type sender mediaUrl');

    res.json({ messages: messages.reverse() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/messages/conversations/:id/messages - Send message with media
router.post(
  '/conversations/:id/messages',
  protect,
  upload.single('media'),
  async (req, res) => {
    try {
      const conversation = await Conversation.findOne({
        _id: req.params.id,
        participants: req.user._id,
      });
      if (!conversation) return res.status(404).json({ error: 'Conversation not found' });

      const { type = 'text', text, replyTo, viewOnce } = req.body;

      const messageData = {
        conversation: req.params.id,
        sender: req.user._id,
        type,
        text,
        replyTo,
        viewOnce: viewOnce === 'true',
        readBy: [{ user: req.user._id, readAt: new Date() }],
      };

      if (req.file) {
        messageData.mediaUrl = getFileUrl(req, req.file.path);
        messageData.mediaType = req.file.mimetype;
        messageData.fileName = req.file.originalname;
        messageData.fileSize = req.file.size;
      }

      if (conversation.disappearingMessages && conversation.disappearAfter > 0) {
        messageData.deleteAt = new Date(Date.now() + conversation.disappearAfter * 1000);
      }

      const message = await Message.create(messageData);
      await message.populate('sender', 'username displayName avatar');

      await Conversation.findByIdAndUpdate(req.params.id, {
        lastMessage: message._id,
        lastMessageAt: new Date(),
      });

      // Emit via socket
      req.app.get('io').to(`conversation:${req.params.id}`).emit('message:new', message);

      res.status(201).json({ message });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// DELETE /api/messages/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ error: 'Message not found' });

    if (message.sender.toString() === req.user._id.toString()) {
      message.isDeleted = true;
      await message.save();
      req.app.get('io').to(`conversation:${message.conversation}`).emit('message:deleted', { messageId: message._id });
    } else {
      message.deletedFor.push(req.user._id);
      await message.save();
    }

    res.json({ message: 'Message deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// POST /api/messages/:id/view-snap - Mark a snap as viewed
router.post('/:id/view-snap', protect, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ error: 'Not found' });
    if (!message.viewOnce) return res.status(400).json({ error: 'Not a snap' });

    message.viewedBy.addToSet(req.user._id);
    await message.save();

    req.app.get('io')
      .to(`conversation:${message.conversation}`)
      .emit('snap:viewed', { messageId: message._id, viewedBy: message.viewedBy });

    res.json({ viewed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;