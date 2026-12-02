import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserPlus, UserCheck, UserX, Users, X, Loader2, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api.js';
import { toast } from 'react-toastify';

function UserCard({ user, actions }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, height: 0 }}
      className="flex items-center gap-3 p-3 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
    >
      <Link to={`/${user.username}`}>
        <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
          {user.avatar ? (
            <img src={user.avatar} className="w-full h-full object-cover" alt="" />
          ) : (
            <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">
              {user.displayName?.[0]}
            </div>
          )}
        </div>
      </Link>

      <div className="flex-1 min-w-0">
        <Link to={`/${user.username}`} className="font-semibold text-sm hover:text-primary-500">
          {user.displayName}
        </Link>
        <p className="text-xs text-gray-500 truncate">@{user.username}</p>
        {user.headline && <p className="text-xs text-gray-400 truncate">{user.headline}</p>}
      </div>

      <div className="flex gap-2 flex-shrink-0">
        {actions}
      </div>
    </motion.div>
  );
}

export default function FriendRequests({ onClose }) {
  const { user } = useSelector((s) => s.auth);
  const [received, setReceived] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [friends, setFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('requests');
  const [processingId, setProcessingId] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [reqRes, sugRes, friendRes] = await Promise.allSettled([
        api.get('/users/me/friend-requests'),
        api.get(`/users/${user._id}/suggestions`),
        api.get('/users/me/friends'),
      ]);

      if (reqRes.status === 'fulfilled') setReceived(reqRes.value.data.received || []);
      if (sugRes.status === 'fulfilled') setSuggestions(sugRes.value.data.suggestions || []);
      if (friendRes.status === 'fulfilled') setFriends(friendRes.value.data.friends || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  const handleAccept = async (requesterId) => {
    setProcessingId(requesterId);
    try {
      await api.post(`/users/${requesterId}/friend-accept`);
      setReceived((prev) => prev.filter((u) => u._id !== requesterId));
      toast.success('Friend request accepted!');
    } catch {
      toast.error('Failed to accept request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (requesterId) => {
    setProcessingId(requesterId);
    try {
      await api.post(`/users/${requesterId}/friend-decline`);
      setReceived((prev) => prev.filter((u) => u._id !== requesterId));
      toast.info('Request declined');
    } catch {} finally {
      setProcessingId(null);
    }
  };

  const handleSendRequest = async (targetId) => {
    setProcessingId(targetId);
    try {
      await api.post(`/users/${targetId}/friend-request`);
      setSuggestions((prev) => prev.filter((u) => u._id !== targetId));
      toast.success('Friend request sent!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send request');
    } finally {
      setProcessingId(null);
    }
  };

  const handleUnfriend = async (targetId) => {
    setProcessingId(targetId);
    try {
      await api.post(`/users/${targetId}/unfriend`);
      setFriends((prev) => prev.filter((u) => u._id !== targetId));
      toast.info('Friend removed');
    } catch {} finally {
      setProcessingId(null);
    }
  };

  const TABS = [
    { key: 'requests', label: 'Requests', count: received.length },
    { key: 'suggestions', label: 'Suggestions', count: null },
    { key: 'friends', label: 'Friends', count: friends.length },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
          <h2 className="text-xl font-bold">People</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex p-2 gap-1 border-b border-gray-100 dark:border-gray-700 flex-shrink-0">
          {TABS.map(({ key, label, count }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all relative ${tab === key ? 'bg-primary-500 text-white' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
            >
              {label}
              {count != null && count > 0 && (
                <span className={`absolute -top-1 -right-1 w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${tab === key ? 'bg-white text-primary-500' : 'bg-red-500 text-white'}`}>
                  {count > 9 ? '9+' : count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
            </div>
          ) : (
            <AnimatePresence>
              {tab === 'requests' && (
                received.length === 0 ? (
                  <motion.div key="empty-req" className="text-center py-10 text-gray-400">
                    <UserPlus className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">No pending requests</p>
                  </motion.div>
                ) : received.map((u) => (
                  <UserCard
                    key={u._id}
                    user={u}
                    actions={
                      processingId === u._id ? (
                        <Loader2 className="w-5 h-5 animate-spin text-primary-500" />
                      ) : (
                        <>
                          <button
                            onClick={() => handleAccept(u._id)}
                            className="w-9 h-9 rounded-full bg-primary-500 text-white flex items-center justify-center hover:bg-primary-600"
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDecline(u._id)}
                            className="w-9 h-9 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center hover:bg-gray-300"
                          >
                            <UserX className="w-4 h-4" />
                          </button>
                        </>
                      )
                    }
                  />
                ))
              )}

              {tab === 'suggestions' && (
                suggestions.length === 0 ? (
                  <motion.div key="empty-sug" className="text-center py-10 text-gray-400">
                    <Sparkles className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">No suggestions yet</p>
                    <p className="text-sm">Complete your profile to get better suggestions</p>
                  </motion.div>
                ) : suggestions.map((u) => (
                  <UserCard
                    key={u._id}
                    user={u}
                    actions={
                      processingId === u._id ? (
                        <Loader2 className="w-5 h-5 animate-spin text-primary-500" />
                      ) : (
                        <button
                          onClick={() => handleSendRequest(u._id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary-50 dark:bg-primary-900/20 text-primary-600 text-xs font-semibold hover:bg-primary-100"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Add
                        </button>
                      )
                    }
                  />
                ))
              )}

              {tab === 'friends' && (
                friends.length === 0 ? (
                  <motion.div key="empty-fr" className="text-center py-10 text-gray-400">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">No friends yet</p>
                    <p className="text-sm">Add friends to see them here</p>
                  </motion.div>
                ) : friends.map((u) => (
                  <UserCard
                    key={u._id}
                    user={u}
                    actions={
                      processingId === u._id ? (
                        <Loader2 className="w-5 h-5 animate-spin text-primary-500" />
                      ) : (
                        <button
                          onClick={() => handleUnfriend(u._id)}
                          className="px-3 py-1.5 rounded-full border border-gray-300 dark:border-gray-600 text-xs font-semibold text-gray-600 hover:bg-red-50 hover:border-red-300 hover:text-red-500"
                        >
                          Unfriend
                        </button>
                      )
                    }
                  />
                ))
              )}
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
