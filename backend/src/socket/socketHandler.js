import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isValidCoords, locationUpdate } from '../services/location.js';
import Message from '../models/Message.js';
import Conversation from '../models/Conversation.js';
import Notification from '../models/Notification.js';

// Map userId -> Set of socketIds
const onlineUsers = new Map();

export const initSocket = (io) => {
  // Auth middleware for sockets
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
      const user = await User.findById(decoded.id).select('_id username displayName avatar');
      if (!user) return next(new Error('User not found'));
      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    console.log(`User connected: ${userId}`);

    // Track online users
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);

    // Update user online status
    await User.findByIdAndUpdate(userId, { isOnline: true, lastActive: new Date() });
    io.emit('user:online', { userId });

    // Join user's conversation rooms
    const conversations = await Conversation.find({ participants: userId }).select('_id');
    conversations.forEach((c) => socket.join(`conversation:${c._id}`));

    // Join user's personal room for notifications
    socket.join(`user:${userId}`);

    // ─── MESSAGING ──────────────────────────────────────────────────────────

    socket.on('message:send', async (data) => {
      try {
        const { conversationId, type, text, mediaUrl, replyTo, viewOnce } = data;

        const conversation = await Conversation.findOne({
          _id: conversationId,
          participants: userId,
        });
        if (!conversation) return;

        const message = await Message.create({
          conversation: conversationId,
          sender: userId,
          type: type || 'text',
          text,
          mediaUrl,
          replyTo,
          viewOnce,
          readBy: [{ user: userId, readAt: new Date() }],
        });

        await message.populate('sender', 'username displayName avatar');
        if (replyTo) await message.populate('replyTo');

        // Auto-delete for disappearing messages
        if (conversation.disappearingMessages && conversation.disappearAfter > 0) {
          message.deleteAt = new Date(Date.now() + conversation.disappearAfter * 1000);
          await message.save();
        }

        // Update conversation
        await Conversation.findByIdAndUpdate(conversationId, {
          lastMessage: message._id,
          lastMessageAt: new Date(),
        });

        // Emit to conversation room
        io.to(`conversation:${conversationId}`).emit('message:new', message);

        // Send notifications to other participants
        const others = conversation.participants.filter((p) => p.toString() !== userId);
        for (const recipientId of others) {
          const notification = await Notification.create({
            recipient: recipientId,
            sender: userId,
            type: 'message',
            refModel: 'Message',
            refId: message._id,
            text: type === 'text' ? text?.substring(0, 100) : `Sent a ${type}`,
          });
          io.to(`user:${recipientId}`).emit('notification:new', notification);
        }
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('message:react', async ({ messageId, emoji }) => {
      try {
        const message = await Message.findById(messageId);
        if (!message) return;

        const existing = message.reactions.find((r) => r.user.toString() === userId);
        if (existing) {
          existing.emoji = emoji;
        } else {
          message.reactions.push({ user: userId, emoji });
        }
        await message.save();

        io.to(`conversation:${message.conversation}`).emit('message:reacted', {
          messageId,
          reactions: message.reactions,
        });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('message:read', async ({ conversationId }) => {
      try {
        const now = new Date();
        await Message.updateMany(
          { conversation: conversationId, 'readBy.user': { $ne: userId } },
          { $push: { readBy: { user: userId, readAt: now } } }
        );

        socket.to(`conversation:${conversationId}`).emit('message:read', {
          conversationId,
          userId,
          readAt: now,
        });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    socket.on('typing:start', ({ conversationId }) => {
      socket.to(`conversation:${conversationId}`).emit('typing:start', { userId, conversationId });
    });

    socket.on('typing:stop', ({ conversationId }) => {
      socket.to(`conversation:${conversationId}`).emit('typing:stop', { userId, conversationId });
    });

    // ─── VIDEO / VOICE CALLS ─────────────────────────────────────────────────

    socket.on('call:initiate', ({ conversationId, callType, recipientIds }) => {
      recipientIds.forEach((recipientId) => {
        io.to(`user:${recipientId}`).emit('call:incoming', {
          callerId: userId,
          callerName: socket.user.displayName,
          callerAvatar: socket.user.avatar,
          conversationId,
          callType,
        });
      });
    });

    socket.on('call:accept', ({ conversationId, callerId }) => {
      io.to(`user:${callerId}`).emit('call:accepted', { userId, conversationId });
    });

    socket.on('call:decline', ({ conversationId, callerId }) => {
      io.to(`user:${callerId}`).emit('call:declined', { userId, conversationId });
    });

    socket.on('call:end', ({ conversationId, participantIds }) => {
      participantIds.forEach((pid) => {
        io.to(`user:${pid}`).emit('call:ended', { userId, conversationId });
      });
    });

    // WebRTC signaling
    socket.on('rtc:offer', ({ to, offer, conversationId }) => {
      io.to(`user:${to}`).emit('rtc:offer', { from: userId, offer, conversationId });
    });

    socket.on('rtc:answer', ({ to, answer, conversationId }) => {
      io.to(`user:${to}`).emit('rtc:answer', { from: userId, answer, conversationId });
    });

    socket.on('rtc:candidate', ({ to, candidate }) => {
      io.to(`user:${to}`).emit('rtc:candidate', { from: userId, candidate });
    });

    // ─── LOCATION ────────────────────────────────────────────────────────────

    // Same rules as PUT /api/users/me/location: nothing is stored while sharing
    // is off, and friends only ever receive the shared (possibly approximate) point.
    socket.on('location:update', async ({ coordinates } = {}) => {
      try {
        const [lng, lat] = Array.isArray(coordinates) ? coordinates.map(Number) : [];
        if (!isValidCoords(lng, lat)) return;
        const user = await User.findById(userId).select('privacy');
        const visibility = user?.privacy?.location?.visibility || 'off';
        if (visibility === 'off') return;
        const updated = await User.findByIdAndUpdate(
          userId,
          locationUpdate([lng, lat], user.privacy.location.precision),
          { new: true }
        ).select('friends sharedLocation location.updatedAt');
        updated.friends.forEach((friendId) => {
          io.to(`user:${friendId}`).emit('location:friend', {
            userId,
            coordinates: updated.sharedLocation.coordinates,
            updatedAt: updated.location.updatedAt,
          });
        });
      } catch (err) {
        socket.emit('error', { message: err.message });
      }
    });

    // ─── DISCONNECT ──────────────────────────────────────────────────────────

    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          await User.findByIdAndUpdate(userId, { isOnline: false, lastActive: new Date() });
          io.emit('user:offline', { userId });
        }
      }
    });
  });
};

export const getOnlineUsers = () => Array.from(onlineUsers.keys());
export const isUserOnline = (userId) => onlineUsers.has(userId);
