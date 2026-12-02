import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Hash, TrendingUp, Loader2, ArrowLeft } from 'lucide-react';
import api from '../services/api.js';

function PostGrid({ posts }) {
  return (
    <div className="grid grid-cols-3 gap-1">
      {posts.map((post) => {
        const firstMedia = post.media?.[0];
        return (
          <motion.div
            key={post._id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative aspect-square bg-gray-200 dark:bg-gray-700 overflow-hidden cursor-pointer group"
          >
            {firstMedia ? (
              firstMedia.type === 'video' ? (
                <video src={firstMedia.url} className="w-full h-full object-cover" muted />
              ) : (
                <img src={firstMedia.url} alt="" className="w-full h-full object-cover" />
              )
            ) : (
              <div className="w-full h-full flex items-center justify-center p-3 bg-gradient-to-br from-primary-50 to-purple-50 dark:from-primary-900/20 dark:to-purple-900/20">
                <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-4 text-center leading-relaxed">
                  {post.caption || post.text}
                </p>
              </div>
            )}

            {/* Hover overlay */}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <div className="flex gap-4 text-white text-sm font-bold">
                <span>❤️ {post.likes?.length || 0}</span>
                <span>💬 {post.comments?.length || 0}</span>
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function TopPosts({ posts }) {
  if (!posts.length) return null;
  return (
    <div className="mb-4">
      <p className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1 mb-2">Top Posts</p>
      <div className="grid grid-cols-3 gap-1">
        {posts.slice(0, 3).map((post) => {
          const firstMedia = post.media?.[0];
          return (
            <div
              key={post._id}
              className="relative bg-gray-200 dark:bg-gray-700 overflow-hidden"
              style={{ aspectRatio: '1', border: '2px solid var(--primary-color, #6366f1)' }}
            >
              {firstMedia ? (
                <img src={firstMedia.url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-2 bg-gradient-to-br from-primary-100 to-purple-100">
                  <p className="text-xs text-gray-700 line-clamp-3 text-center">{post.caption || post.text}</p>
                </div>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 p-1">
                <p className="text-white text-[10px] font-bold">❤️ {post.likes?.length || 0}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Hashtag() {
  const { tag } = useParams();
  const [posts, setPosts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/posts/hashtag/${tag}?page=1&limit=30`);
        setPosts(res.data.posts || []);
        setTotal(res.data.total || 0);
        setHasMore((res.data.posts?.length || 0) < (res.data.total || 0));
        setPage(1);
      } catch {} finally {
        setLoading(false);
      }
    };
    if (tag) load();
  }, [tag]);

  const loadMore = async () => {
    try {
      const nextPage = page + 1;
      const res = await api.get(`/posts/hashtag/${tag}?page=${nextPage}&limit=30`);
      setPosts((prev) => [...prev, ...(res.data.posts || [])]);
      setPage(nextPage);
      setHasMore(posts.length + (res.data.posts?.length || 0) < (res.data.total || 0));
    } catch {}
  };

  // Sort by likes for "top posts"
  const sorted = [...posts].sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));

  return (
    <div className="max-w-2xl mx-auto pb-8">
      {/* Header */}
      <div className="card p-5 mb-4">
        <Link to="/" className="flex items-center gap-1 text-sm text-gray-500 mb-3 hover:text-primary-500">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center">
            <Hash className="w-8 h-8 text-primary-500" />
          </div>
          <div>
            <h1 className="text-2xl font-black">#{tag}</h1>
            <p className="text-sm text-gray-500 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {loading ? '...' : `${total.toLocaleString()} posts`}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
        </div>
      ) : posts.length === 0 ? (
        <div className="card p-10 text-center text-gray-400">
          <Hash className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No posts yet for #{tag}</p>
          <p className="text-sm">Be the first to use this hashtag!</p>
        </div>
      ) : (
        <>
          <TopPosts posts={sorted} />
          <PostGrid posts={posts} />
          {hasMore && (
            <button
              onClick={loadMore}
              className="w-full mt-4 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              Load more
            </button>
          )}
        </>
      )}
    </div>
  );
}
