import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Repeat2, Share } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { motion } from 'framer-motion';
import api from '../../services/api.js';
import { useSelector } from 'react-redux';

export default function TweetCard({ tweet }) {
  const { user } = useSelector((s) => s.auth);
  const [liked, setLiked] = useState(tweet.likes?.some((l) => l === user?._id || l?._id === user?._id));
  const [likeCount, setLikeCount] = useState(tweet.likes?.length || 0);

  const handleLike = async () => {
    setLiked(!liked);
    setLikeCount((c) => liked ? c - 1 : c + 1);
    try { await api.post(`/posts/${tweet._id}/like`); } catch {
      setLiked(liked);
      setLikeCount((c) => liked ? c + 1 : c - 1);
    }
  };

  return (
    <div className="card p-4 mb-3 flex gap-3">
      <Link to={`/${tweet.author?.username}`} className="flex-shrink-0">
        <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200">
          {tweet.author?.avatar ? <img src={tweet.author.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-sm">{tweet.author?.displayName?.[0]}</div>}
        </div>
      </Link>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <Link to={`/${tweet.author?.username}`} className="font-semibold text-sm hover:underline">{tweet.author?.displayName}</Link>
          <span className="text-xs text-gray-400">@{tweet.author?.username}</span>
          <span className="text-xs text-gray-400">·</span>
          <span className="text-xs text-gray-400">{formatDistanceToNow(new Date(tweet.createdAt), { addSuffix: true })}</span>
        </div>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">
          {(tweet.text || tweet.caption)?.split(/(\s#\w+|\B#\w+)/g).map((part, i) =>
            part.trim().startsWith('#') ? <span key={i} className="text-primary-500">{part}</span> : part
          )}
        </p>
        <div className="flex items-center gap-6 mt-3 text-gray-500">
          <button onClick={handleLike} className="flex items-center gap-1.5 text-xs hover:text-red-500 transition-colors">
            <motion.div whileTap={{ scale: 1.3 }}>
              <Heart className={`w-4 h-4 ${liked ? 'fill-red-500 text-red-500' : ''}`} />
            </motion.div>
            {likeCount > 0 && likeCount}
          </button>
          <button className="flex items-center gap-1.5 text-xs hover:text-primary-500 transition-colors">
            <MessageCircle className="w-4 h-4" />
            {tweet.comments?.length > 0 && tweet.comments.length}
          </button>
          <button className="flex items-center gap-1.5 text-xs hover:text-green-500 transition-colors">
            <Repeat2 className="w-4 h-4" />
            {tweet.reposts?.length > 0 && tweet.reposts.length}
          </button>
          <button className="flex items-center gap-1.5 text-xs hover:text-primary-500 transition-colors">
            <Share className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
