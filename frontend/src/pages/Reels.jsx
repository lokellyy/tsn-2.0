import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, MessageCircle, Share2, Music2, Volume2, VolumeX, Plus, Loader2 } from 'lucide-react';
import api from '../services/api.js';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';

function ReelItem({ reel, isActive }) {
  const videoRef = useRef(null);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(reel.likes?.length || 0);
  const [muted, setMuted] = useState(true);
  const [showComments, setShowComments] = useState(false);

  useEffect(() => {
    if (!videoRef.current) return;
    if (isActive) {
      videoRef.current.play().catch(() => {});
      api.post(`/reels/${reel._id}/view`).catch(() => {});
    } else {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [isActive, reel._id]);

  const handleLike = async () => {
    try {
      const res = await api.post(`/reels/${reel._id}/like`);
      setLiked(res.data.liked);
      setLikeCount(res.data.count);
    } catch {}
  };

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center">
      <video
        ref={videoRef}
        src={reel.videoUrl}
        className="max-h-full max-w-full object-contain"
        loop
        muted={muted}
        playsInline
        poster={reel.thumbnailUrl}
      />

      {/* Overlay */}
      <div className="absolute inset-0 reel-overlay pointer-events-none" />

      {/* Bottom info */}
      <div className="absolute bottom-6 left-4 right-16 text-white">
        <Link to={`/${reel.author?.username}`} className="flex items-center gap-2 mb-2">
          <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-white bg-gray-400">
            {reel.author?.avatar && <img src={reel.author.avatar} className="w-full h-full object-cover" alt="" />}
          </div>
          <span className="font-semibold text-sm">{reel.author?.displayName}</span>
        </Link>
        {reel.caption && <p className="text-sm line-clamp-2">{reel.caption}</p>}
        {reel.audio?.name && (
          <div className="flex items-center gap-1 mt-1 text-xs opacity-80">
            <Music2 className="w-3 h-3 animate-spin" />
            <span>{reel.audio.name}</span>
          </div>
        )}
      </div>

      {/* Right actions */}
      <div className="absolute right-3 bottom-24 flex flex-col items-center gap-5">
        <button onClick={handleLike} className="flex flex-col items-center gap-1 text-white">
          <motion.div whileTap={{ scale: 1.3 }} className={`w-10 h-10 flex items-center justify-center rounded-full ${liked ? 'bg-red-500' : 'bg-black/40'}`}>
            <Heart className={`w-5 h-5 ${liked ? 'fill-white' : ''}`} />
          </motion.div>
          <span className="text-xs font-semibold">{likeCount}</span>
        </button>

        <button onClick={() => setShowComments(true)} className="flex flex-col items-center gap-1 text-white">
          <div className="w-10 h-10 flex items-center justify-center rounded-full bg-black/40">
            <MessageCircle className="w-5 h-5" />
          </div>
          <span className="text-xs font-semibold">{reel.comments?.length || 0}</span>
        </button>

        <button className="flex flex-col items-center gap-1 text-white">
          <div className="w-10 h-10 flex items-center justify-center rounded-full bg-black/40">
            <Share2 className="w-5 h-5" />
          </div>
        </button>

        <button onClick={() => setMuted(!muted)} className="text-white">
          <div className="w-10 h-10 flex items-center justify-center rounded-full bg-black/40">
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </div>
        </button>
      </div>

      {/* Views */}
      <div className="absolute top-4 right-4 text-white text-xs bg-black/40 rounded-full px-2 py-0.5">
        {(reel.views || 0).toLocaleString()} views
      </div>
    </div>
  );
}

export default function Reels() {
  const [reels, setReels] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef(null);

  useEffect(() => {
    api.get('/reels/for-you').then((res) => {
      setReels(res.data.reels);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    const { scrollTop, clientHeight } = containerRef.current;
    const index = Math.round(scrollTop / clientHeight);
    setActiveIndex(index);

    // Load more
    if (index >= reels.length - 3) {
      const lastId = reels[reels.length - 1]?._id;
      api.get(`/reels/for-you?cursor=${lastId}`).then((res) => {
        if (res.data.reels?.length > 0) setReels((prev) => [...prev, ...res.data.reels]);
      }).catch(() => {});
    }
  }, [reels]);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.addEventListener('scroll', handleScroll, { passive: true });
    return () => el?.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  if (loading) return <div className="flex justify-center items-center h-[calc(100vh-5rem)]"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>;

  return (
    <div className="fixed inset-0 bg-black z-10" style={{ top: 0 }}>
      <div
        ref={containerRef}
        className="h-full overflow-y-scroll snap-y snap-mandatory"
        style={{ scrollbarWidth: 'none' }}
      >
        {reels.map((reel, i) => (
          <div key={reel._id} className="h-screen w-full snap-start flex-shrink-0">
            <ReelItem reel={reel} isActive={i === activeIndex} />
          </div>
        ))}
        {reels.length === 0 && (
          <div className="h-screen flex items-center justify-center text-white text-center">
            <div>
              <p className="text-lg font-semibold">No reels yet</p>
              <p className="text-sm text-gray-400">Be the first to upload!</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
