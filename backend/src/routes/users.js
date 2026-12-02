import express from 'express';
import { protect, optionalAuth } from '../middleware/auth.js';
import { upload, getFileUrl } from '../middleware/upload.js';
import User from '../models/User.js';
import Post from '../models/Post.js';
import Notification from '../models/Notification.js';
import {
  VISIBILITY, PRECISION, isValidCoords, locationCutoff, radiusToRadians, distanceMeters,
  locationUpdate, clearLocationUpdate, locationStatus,
} from '../services/location.js';

const router = express.Router();

// GET /api/users/me - Current user
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -refreshTokens');
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/nearby?lat=&lng=&radius= - People sharing their location near a point.
// Privacy is enforced here: only people whose setting lets this viewer see them,
// whose location is fresh (see LOCATION_TTL_HOURS), and with no block either way.
// Only the shared point is returned, never the exact one.
// (Declared before /:username so Express does not treat 'nearby' as a username.)
router.get('/nearby', protect, async (req, res) => {
  try {
    const lng = Number(req.query.lng);
    const lat = Number(req.query.lat);
    if (!isValidCoords(lng, lat)) return res.status(400).json({ error: 'Valid lat and lng are required' });
    const radius = Math.min(Math.max(Number(req.query.radius) || 10000, 100), 50000); // meters

    const me = await User.findById(req.user._id).select('blocked');

    const users = await User.find({
      _id: { $ne: me._id, $nin: me.blocked || [] },
      blocked: { $ne: me._id },
      'location.updatedAt': { $gte: locationCutoff() },
      $or: [
        { 'privacy.location.visibility': 'everyone' },
        { 'privacy.location.visibility': 'friends', friends: me._id },
      ],
      sharedLocation: { $geoWithin: { $centerSphere: [[lng, lat], radiusToRadians(radius)] } },
    })
      .select('username displayName avatar friends sharedLocation location.city location.updatedAt privacy.location.precision')
      .limit(200)
      .lean();

    const myId = me._id.toString();
    const result = users
      .map((u) => ({
        _id: u._id,
        username: u.username,
        displayName: u.displayName,
        avatar: u.avatar,
        isFriend: (u.friends || []).some((f) => f.toString() === myId),
        location: {
          coordinates: u.sharedLocation.coordinates,
          city: u.location?.city,
          updatedAt: u.location?.updatedAt,
          approximate: u.privacy?.location?.precision !== 'exact',
        },
        distance: Math.round(distanceMeters([lng, lat], u.sharedLocation.coordinates)),
      }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 50);

    res.json({ users: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/me/location - My sharing settings and whether I'm live
router.get('/me/location', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('privacy location');
    res.json({ location: locationStatus(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/me/location { lat, lng, city? } - Share my current position.
// Nothing is stored while my visibility is 'off'.
router.put('/me/location', protect, async (req, res) => {
  try {
    const lng = Number(req.body.lng);
    const lat = Number(req.body.lat);
    if (!isValidCoords(lng, lat)) return res.status(400).json({ error: 'Valid lat and lng are required' });

    const user = await User.findById(req.user._id).select('privacy location friends');
    const { visibility, precision } = locationStatus(user);
    if (visibility === 'off') return res.json({ location: locationStatus(user), stored: false });

    const city = typeof req.body.city === 'string' ? req.body.city.slice(0, 80) : undefined;
    const updated = await User.findByIdAndUpdate(req.user._id, locationUpdate([lng, lat], precision, { city }), { new: true })
      .select('privacy location sharedLocation friends');

    req.app.get('io')?.to(updated.friends.map((f) => `user:${f}`)).emit('location:friend', {
      userId: updated._id,
      coordinates: updated.sharedLocation.coordinates,
      updatedAt: updated.location.updatedAt,
    });

    res.json({ location: locationStatus(updated), stored: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/me/location - Stop sharing now and forget my position
router.delete('/me/location', protect, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.user._id, clearLocationUpdate(), { new: true }).select('privacy location');
    res.json({ location: locationStatus(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/settings/location { visibility?, precision? }
router.put('/settings/location', protect, async (req, res) => {
  try {
    const { visibility, precision } = req.body;
    if (visibility !== undefined && !VISIBILITY.includes(visibility)) return res.status(400).json({ error: 'Invalid visibility' });
    if (precision !== undefined && !PRECISION.includes(precision)) return res.status(400).json({ error: 'Invalid precision' });

    const user = await User.findById(req.user._id).select('privacy location');
    if (visibility) user.privacy.location.visibility = visibility;
    if (precision) user.privacy.location.precision = precision;
    await user.save();

    let updated = user;
    if (user.privacy.location.visibility === 'off') {
      // Turning sharing off also forgets the stored position.
      updated = await User.findByIdAndUpdate(user._id, clearLocationUpdate(), { new: true }).select('privacy location');
    } else if (user.location?.updatedAt) {
      // Re-derive the shared point in case precision changed.
      updated = await User.findByIdAndUpdate(
        user._id,
        locationUpdate(user.location.coordinates, user.privacy.location.precision, { now: user.location.updatedAt }),
        { new: true }
      ).select('privacy location');
    }
    res.json({ location: locationStatus(updated) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:username - Public profile
router.get('/:username', optionalAuth, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username })
      .select('-password -refreshTokens -email -phone -blocked -privacy -sharedLocation -location.coordinates -location.updatedAt')
      .populate('followers', 'username displayName avatar')
      .populate('following', 'username displayName avatar');

    if (!user) return res.status(404).json({ error: 'User not found' });

    const isFollowing = req.user ? user.followers.some((f) => f._id.toString() === req.user._id.toString()) : false;
    const isFriend = req.user ? user.friends.some((f) => f.toString() === req.user._id.toString()) : false;

    res.json({ user, isFollowing, isFriend });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/profile - Update profile
router.put(
  '/profile',
  protect,
  upload.fields([{ name: 'avatar', maxCount: 1 }, { name: 'coverPhoto', maxCount: 1 }]),
  async (req, res) => {
    try {
      const updates = {};
      const allowedFields = [
        'displayName', 'bio', 'website', 'phone', 'headline', 'currentPosition',
        'company', 'industry', 'skills',
      ];
      allowedFields.forEach((f) => {
        if (req.body[f] !== undefined) updates[f] = req.body[f];
      });

      if (req.files?.avatar?.[0]) {
        updates.avatar = getFileUrl(req, req.files.avatar[0].path);
      }
      if (req.files?.coverPhoto?.[0]) {
        updates.coverPhoto = getFileUrl(req, req.files.coverPhoto[0].path);
      }

      // Handle nested arrays
      if (req.body.workExperience) {
        updates.workExperience = JSON.parse(req.body.workExperience);
      }
      if (req.body.education) {
        updates.education = JSON.parse(req.body.education);
      }
      if (req.body.skills) {
        updates.skills = JSON.parse(req.body.skills);
      }

      const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-password -refreshTokens');
      res.json({ user });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// POST /api/users/:id/follow
router.post('/:id/follow', protect, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user._id.toString()) return res.status(400).json({ error: 'Cannot follow yourself' });

    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    const alreadyFollowing = target.followers.includes(req.user._id);

    if (alreadyFollowing) {
      await User.findByIdAndUpdate(targetId, { $pull: { followers: req.user._id } });
      await User.findByIdAndUpdate(req.user._id, { $pull: { following: targetId } });
      res.json({ following: false });
    } else {
      await User.findByIdAndUpdate(targetId, { $addToSet: { followers: req.user._id } });
      await User.findByIdAndUpdate(req.user._id, { $addToSet: { following: targetId } });

      // Notification
      await Notification.create({ recipient: targetId, sender: req.user._id, type: 'follow' });
      req.app.get('io').to(`user:${targetId}`).emit('notification:new', { type: 'follow', sender: req.user._id });

      res.json({ following: true });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/friend-request
router.post('/:id/friend-request', protect, async (req, res) => {
  try {
    const targetId = req.params.id;
    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ error: 'User not found' });

    await User.findByIdAndUpdate(targetId, { $addToSet: { 'friendRequests.received': req.user._id } });
    await User.findByIdAndUpdate(req.user._id, { $addToSet: { 'friendRequests.sent': targetId } });

    await Notification.create({ recipient: targetId, sender: req.user._id, type: 'friend_request' });
    req.app.get('io').to(`user:${targetId}`).emit('notification:new', { type: 'friend_request', sender: req.user._id });

    res.json({ message: 'Friend request sent' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/friend-accept
router.post('/:id/friend-accept', protect, async (req, res) => {
  try {
    const requesterId = req.params.id;

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { friends: requesterId },
      $pull: { 'friendRequests.received': requesterId },
    });
    await User.findByIdAndUpdate(requesterId, {
      $addToSet: { friends: req.user._id },
      $pull: { 'friendRequests.sent': req.user._id },
    });

    await Notification.create({ recipient: requesterId, sender: req.user._id, type: 'friend_accept' });
    req.app.get('io').to(`user:${requesterId}`).emit('notification:new', { type: 'friend_accept', sender: req.user._id });

    res.json({ message: 'Friend request accepted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:id/suggestions - Friend suggestions
router.get('/:id/suggestions', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('friends following matchingProfile.interests');

    const excluded = [req.user._id, ...user.friends, ...user.following];
    const interests = user.matchingProfile?.interests || [];

    let suggestions = [];

    // Try interest-based suggestions first
    if (interests.length > 0) {
      suggestions = await User.find({
        _id: { $nin: excluded },
        'matchingProfile.interests': { $in: interests },
      })
        .select('username displayName avatar bio headline')
        .limit(10);
    }

    // Fall back to most-followed users if not enough results
    if (suggestions.length < 5) {
      const fallback = await User.find({ _id: { $nin: [...excluded, ...suggestions.map((s) => s._id)] } })
        .select('username displayName avatar bio headline followers')
        .sort({ 'followers.length': -1 })
        .limit(10 - suggestions.length);
      suggestions = [...suggestions, ...fallback];
    }

    res.json({ suggestions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/settings/notifications
router.put('/settings/notifications', protect, async (req, res) => {
  try {
    const prefs = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { notificationPreferences: prefs },
      { new: true }
    ).select('notificationPreferences');
    res.json({ notificationPreferences: user.notificationPreferences });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/settings/privacy { profileVisibility?, onlineStatus? }
// Location settings have their own route (/settings/location).
router.put('/settings/privacy', protect, async (req, res) => {
  try {
    const set = {};
    if (['public', 'friends', 'private'].includes(req.body.profileVisibility)) {
      set['privacy.profileVisibility'] = req.body.profileVisibility;
    }
    if (typeof req.body.onlineStatus === 'boolean') set['privacy.onlineStatus'] = req.body.onlineStatus;
    const user = await User.findByIdAndUpdate(req.user._id, { $set: set }, { new: true }).select('privacy');
    res.json({ privacy: user.privacy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/me/friend-requests - Get pending friend requests
router.get('/me/friend-requests', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('friendRequests.received', 'username displayName avatar headline bio')
      .populate('friendRequests.sent', 'username displayName avatar');
    res.json({ received: user.friendRequests.received, sent: user.friendRequests.sent });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/me/friends - Get friends list
router.get('/me/friends', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('friends', 'username displayName avatar headline isOnline location.city');
    res.json({ friends: user.friends });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/friend-decline - Decline friend request
router.post('/:id/friend-decline', protect, async (req, res) => {
  try {
    const requesterId = req.params.id;
    await User.findByIdAndUpdate(req.user._id, { $pull: { 'friendRequests.received': requesterId } });
    await User.findByIdAndUpdate(requesterId, { $pull: { 'friendRequests.sent': req.user._id } });
    res.json({ message: 'Friend request declined' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/unfriend - Remove friend
router.post('/:id/unfriend', protect, async (req, res) => {
  try {
    const targetId = req.params.id;
    await User.findByIdAndUpdate(req.user._id, { $pull: { friends: targetId } });
    await User.findByIdAndUpdate(targetId, { $pull: { friends: req.user._id } });
    res.json({ message: 'Friend removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/block - Block a user
router.post('/:id/block', protect, async (req, res) => {
  try {
    const targetId = req.params.id;
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { blocked: targetId },
      $pull: { friends: targetId, following: targetId, followers: targetId },
    });
    await User.findByIdAndUpdate(targetId, {
      $pull: { friends: req.user._id, following: req.user._id, followers: req.user._id },
    });
    res.json({ message: 'User blocked' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/users/:id/unblock - Unblock a user
router.post('/:id/unblock', protect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { $pull: { blocked: req.params.id } });
    res.json({ message: 'User unblocked' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
