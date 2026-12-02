import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronLeft, ChevronRight, Send, Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import api from '../../services/api.js';

const EMOJIS = ['❤️', '😂', '😮', '😢', '🔥', '👏'];

export default function StoryViewer({ stories, startIndex = 0, onClose }) {
  const [authorIndex, setAuthorIndex] = useState(startIndex);
  const [itemIndex, setItemIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const timerRef = useRef(null);
  const progressRef = useRef(null);

  const group = stories[authorIndex];
  const story = group?.stories[0];
  const item = story?.items[itemIndex];
  const duration = item?.duration || 5;

  useEffect(() => {
    if (!item || paused) return;
    setProgress(0);
    const startTime = Date.now();

    progressRef.current = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      const pct = Math.min((elapsed / duration) * 100, 100);
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(progressRef.current);
        goNext();
      }
    }, 50);

    // Mark as viewed
    if (story?._id) {
      api.post(`/stories/${story._id}/view`, { itemIndex }).catch(() => {});
    }

    return () => clearInterval(progressRef.current);
  }, [authorIndex, itemIndex, paused]);

  const goNext = () => {
    if (itemIndex < (story?.items?.length || 1) - 1) {
      setItemIndex(itemIndex + 1);
      setProgress(0);
    } else if (authorIndex < stories.length - 1) {
      setAuthorIndex(authorIndex + 1);
      setItemIndex(0);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (itemIndex > 0) {
      setItemIndex(itemIndex - 1);
    } else if (authorIndex > 0) {
      setAuthorIndex(authorIndex - 1);
      setItemIndex(0);
    }
    setProgress(0);
  };

  const handleReact = async (emoji) => {
    if (story?._id) {
      await api.post(`/stories/${story._id}/react`, { emoji, itemIndex }).catch(() => {});
    }
    setShowEmojis(false);
  };

  if (!group || !story || !item) return null;

  return (
    <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
      <div className="relative w-full max-w-sm h-full max-h-[90vh] mx-auto">
        {/* Progress bars */}
        <div className="absolute top-3 left-3 right-3 flex gap-1 z-10">
          {story.items.map((_, i) => (
            <div key={i} className="flex-1 h-0.5 bg-white/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-none"
                style={{ width: i < itemIndex ? '100%' : i === itemIndex ? `${progress}%` : '0%' }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-6 left-3 right-3 flex items-center justify-between z-10">
          <Link to={`/${group.author.username}`} className="flex items-center gap-2 text-white" onClick={onClose}>
            <div className="w-8 h-8 rounded-full overflow-hidden border border-white/50">
              {group.author.avatar && <img src={group.author.avatar} className="w-full h-full object-cover" alt="" />}
            </div>
            <div>
              <p className="text-sm font-semibold">{group.author.displayName}</p>
              <p className="text-xs opacity-70">{formatDistanceToNow(new Date(story.createdAt), { addSuffix: true })}</p>
            </div>
          </Link>
          <button onClick={onClose} className="text-white p-1"><X className="w-6 h-6" /></button>
        </div>

        {/* Story Content */}
        <div
          className="w-full h-full rounded-2xl overflow-hidden"
          style={{ background: item.bgColor || '#000' }}
          onMouseDown={() => setPaused(true)}
          onMouseUp={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
        >
          {item.url && (item.type === 'video' ? (
            <video src={item.url} className="w-full h-full object-cover" autoPlay muted={false} />
          ) : (
            <img src={item.url} className="w-full h-full object-cover" alt="" />
          ))}

          {item.text && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="text-white text-2xl font-bold text-center px-8 drop-shadow-lg">{item.text}</p>
            </div>
          )}
        </div>

        {/* Left/Right navigation */}
        <div className="absolute inset-0 flex" style={{ pointerEvents: 'none' }}>
          <div className="flex-1" style={{ pointerEvents: 'auto' }} onClick={goPrev} />
          <div className="flex-1" style={{ pointerEvents: 'auto' }} onClick={goNext} />
        </div>

        {/* Reactions & Reply */}
        <div className="absolute bottom-6 left-3 right-3 flex items-center gap-2 z-10">
          <div className="flex-1 flex gap-2 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2">
            <input
              className="flex-1 bg-transparent text-white text-sm placeholder-white/60 focus:outline-none"
              placeholder="Reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
          </div>
          <button onClick={() => setShowEmojis(!showEmojis)} className="text-white">
            <Heart className="w-7 h-7" />
          </button>
        </div>

        {showEmojis && (
          <div className="absolute bottom-20 right-3 flex gap-2 bg-white dark:bg-gray-800 rounded-2xl p-2 shadow-xl z-20">
            {EMOJIS.map((emoji) => (
              <button key={emoji} onClick={() => handleReact(emoji)} className="text-2xl hover:scale-125 transition-transform">{emoji}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
