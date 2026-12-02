import React, { useState, useEffect, useCallback } from 'react';
import { Search as SearchIcon, TrendingUp, Loader2, Hash } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api.js';
import { motion, AnimatePresence } from 'framer-motion';

const TABS = ['All', 'People', 'Posts', 'Events', 'Reels'];

function UserResult({ user }) {
  return (
    <Link to={`/${user.username}`} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
      <div className="w-11 h-11 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
        {user.avatar ? <img src={user.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{user.displayName[0]}</div>}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate">{user.displayName}</p>
        <p className="text-xs text-gray-500">@{user.username}</p>
        {user.headline && <p className="text-xs text-gray-400 truncate">{user.headline}</p>}
      </div>
    </Link>
  );
}

function PostResult({ post }) {
  return (
    <div className="flex gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700">
      <Link to={`/${post.author?.username}`} className="w-8 h-8 rounded-full overflow-hidden bg-gray-200 flex-shrink-0 mt-0.5">
        {post.author?.avatar && <img src={post.author.avatar} className="w-full h-full object-cover" alt="" />}
      </Link>
      <div className="flex-1">
        <Link to={`/${post.author?.username}`} className="font-semibold text-sm hover:underline">{post.author?.displayName}</Link>
        <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{post.caption || post.text}</p>
        {post.media?.[0] && <img src={post.media[0].url} className="mt-2 rounded-lg max-h-32 object-cover" alt="" />}
      </div>
    </div>
  );
}

export default function Search() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({});
  const [trending, setTrending] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('All');

  useEffect(() => {
    api.get('/search/trending').then((res) => setTrending(res.data)).catch(() => {});
  }, []);

  const search = useCallback(async (q) => {
    if (!q.trim()) { setResults({}); return; }
    setLoading(true);
    try {
      const type = activeTab === 'All' ? 'all' : activeTab.toLowerCase();
      const res = await api.get(`/search?q=${encodeURIComponent(q)}&type=${type}`);
      setResults(res.data.results);
    } catch {} finally { setLoading(false); }
  }, [activeTab]);

  useEffect(() => {
    const timer = setTimeout(() => search(query), 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  const hasResults = query && Object.values(results).some((r) => r?.length > 0);

  return (
    <div className="max-w-2xl mx-auto">
      {/* Search Input */}
      <div className="relative mb-4">
        <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl pl-12 pr-4 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm"
          placeholder="Search people, posts, events..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        {loading && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 animate-spin text-primary-500" />}
      </div>

      {/* Filter tabs */}
      {query && (
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {TABS.map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${activeTab === tab ? 'bg-primary-500 text-white' : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600'}`}>
              {tab}
            </button>
          ))}
        </div>
      )}

      {/* Results */}
      <AnimatePresence mode="wait">
        {query ? (
          <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {!hasResults && !loading && (
              <div className="text-center py-12 text-gray-500">
                <SearchIcon className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No results for "{query}"</p>
              </div>
            )}

            {results.people?.length > 0 && (
              <div className="card p-2 mb-4">
                <h3 className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">People</h3>
                {results.people.map((u) => <UserResult key={u._id} user={u} />)}
              </div>
            )}

            {results.posts?.length > 0 && (
              <div className="card p-2 mb-4">
                <h3 className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Posts</h3>
                {results.posts.map((p) => <PostResult key={p._id} post={p} />)}
              </div>
            )}

            {results.events?.length > 0 && (
              <div className="card p-2 mb-4">
                <h3 className="px-3 py-2 text-xs font-bold text-gray-500 uppercase tracking-wider">Events</h3>
                {results.events.map((e) => (
                  <div key={e._id} className="p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700">
                    <p className="font-semibold text-sm">{e.title}</p>
                    <p className="text-xs text-gray-500">{e.location?.address}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="trending" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {/* Trending Hashtags */}
            {trending?.trendingHashtags?.length > 0 && (
              <div className="card p-4 mb-4">
                <h3 className="font-bold mb-3 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-primary-500" /> Trending Topics</h3>
                <div className="space-y-2">
                  {trending.trendingHashtags.slice(0, 8).map((tag, i) => (
                    <button key={tag._id} onClick={() => setQuery(`#${tag._id}`)} className="w-full flex items-center justify-between p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 text-left">
                      <div className="flex items-center gap-3">
                        <span className="text-gray-400 text-sm font-medium w-5">{i + 1}</span>
                        <div>
                          <p className="font-semibold text-sm">#{tag._id}</p>
                          <p className="text-xs text-gray-500">{tag.count.toLocaleString()} posts</p>
                        </div>
                      </div>
                      <Hash className="w-4 h-4 text-gray-300" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Trending Reels */}
            {trending?.trendingReels?.length > 0 && (
              <div className="card p-4 mb-4">
                <h3 className="font-bold mb-3">🔥 Trending Reels</h3>
                <div className="grid grid-cols-3 gap-2">
                  {trending.trendingReels.slice(0, 6).map((reel) => (
                    <Link key={reel._id} to="/reels" className="aspect-[9/16] rounded-xl overflow-hidden bg-gray-200 relative">
                      {reel.thumbnailUrl && <img src={reel.thumbnailUrl} className="w-full h-full object-cover" alt="" />}
                      <div className="absolute bottom-1 left-1 text-white text-xs font-bold bg-black/50 rounded px-1">
                        {(reel.views || 0) > 1000 ? `${Math.round(reel.views / 1000)}k` : reel.views}
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
