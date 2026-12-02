import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { Heart, MessageCircle, Share2, Bookmark, MoreHorizontal, Send, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import api from '../../services/api.js';

export default function PostCard({ post }) {
  const { user } = useSelector((s) => s.auth);
  const [liked, setLiked] = useState(post.likes?.some((l) => l === user?._id || l?._id === user?._id));
  const [likeCount, setLikeCount] = useState(post.likes?.length || 0);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState(post.comments || []);
  const [mediaIndex, setMediaIndex] = useState(0);

  const handleLike = async () => {
    setLiked(!liked);
    setLikeCount((c) => liked ? c - 1 : c + 1);
    try {
      await api.post(`/posts/${post._id}/like`);
    } catch {
      setLiked(liked);
      setLikeCount((c) => liked ? c + 1 : c - 1);
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      const res = await api.post(`/posts/${post._id}/comment`, { text: commentText });
      setComments((prev) => [...prev, res.data.comment]);
      setCommentText('');
    } catch {}
  };

  return (
    <div className="card mb-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4">
        <Link to={`/${post.author?.username}`} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200">
            {post.author?.avatar ? <img src={post.author.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{post.author?.displayName?.[0]}</div>}
          </div>
          <div>
            <p className="text-sm font-semibold">{post.author?.displayName}</p>
            <p className="text-xs text-gray-400">{formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}</p>
          </div>
        </Link>
        <button className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
          <MoreHorizontal className="w-5 h-5 text-gray-400" />
        </button>
      </div>

      {/* Caption */}
      {post.caption && (
        <p className="px-4 pb-3 text-sm leading-relaxed">
          {post.caption.split(/(\s#\w+|\B#\w+)/g).map((part, i) =>
            part.trim().startsWith('#') ? (
              <Link key={i} to={`/hashtag/${part.trim().slice(1)}`} className="text-primary-500 hover:underline">{part}</Link>
            ) : part
          )}
        </p>
      )}

      {/* Media */}
      {post.media?.length > 0 && (
        <div className="relative bg-black">
          {post.media[mediaIndex].type === 'video' ? (
            <video src={post.media[mediaIndex].url} className="w-full max-h-96 object-contain" controls />
          ) : (
            <img src={post.media[mediaIndex].url} alt="" className="w-full max-h-96 object-cover" />
          )}
          {post.media.length > 1 && (
            <>
              <button onClick={() => setMediaIndex((i) => Math.max(0, i - 1))} disabled={mediaIndex === 0} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 rounded-full flex items-center justify-center text-white disabled:opacity-30">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button onClick={() => setMediaIndex((i) => Math.min(post.media.length - 1, i + 1))} disabled={mediaIndex === post.media.length - 1} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 rounded-full flex items-center justify-center text-white disabled:opacity-30">
                <ChevronRight className="w-5 h-5" />
              </button>
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                {post.media.map((_, i) => <div key={i} className={`w-1.5 h-1.5 rounded-full ${i === mediaIndex ? 'bg-white' : 'bg-white/50'}`} />)}
              </div>
            </>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-4">
          <button onClick={handleLike} className="flex items-center gap-1.5 text-sm font-medium">
            <motion.div whileTap={{ scale: 1.4 }}>
              <Heart className={`w-5 h-5 transition-colors ${liked ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} />
            </motion.div>
            <span className={liked ? 'text-red-500' : 'text-gray-600'}>{likeCount}</span>
          </button>
          <button onClick={() => setShowComments(!showComments)} className="flex items-center gap-1.5 text-sm font-medium text-gray-600">
            <MessageCircle className="w-5 h-5" />
            <span>{comments.length}</span>
          </button>
          <button className="flex items-center gap-1.5 text-sm font-medium text-gray-600">
            <Share2 className="w-5 h-5" />
            <span>{post.reposts?.length || 0}</span>
          </button>
        </div>
        <button className="text-gray-400 hover:text-primary-500">
          <Bookmark className="w-5 h-5" />
        </button>
      </div>

      {/* Comments section */}
      {showComments && (
        <div className="border-t border-gray-100 dark:border-gray-700 px-4 py-3">
          {comments.slice(-3).map((comment) => (
            <div key={comment._id} className="flex gap-2 mb-2">
              <Link to={`/${comment.author?.username}`}>
                <div className="w-7 h-7 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                  {comment.author?.avatar ? <img src={comment.author.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center text-xs font-bold text-gray-500">{comment.author?.displayName?.[0]}</div>}
                </div>
              </Link>
              <div className="bg-gray-50 dark:bg-gray-700 rounded-2xl px-3 py-2 text-sm flex-1">
                <Link to={`/${comment.author?.username}`} className="font-semibold text-xs hover:underline">{comment.author?.displayName}</Link>
                <p className="text-gray-700 dark:text-gray-300">{comment.text}</p>
              </div>
            </div>
          ))}
          {/* Add comment */}
          <form onSubmit={handleComment} className="flex gap-2 mt-2">
            <input
              className="flex-1 bg-gray-50 dark:bg-gray-700 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Add a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" disabled={!commentText.trim()} className="text-primary-500 disabled:opacity-30">
              <Send className="w-5 h-5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
