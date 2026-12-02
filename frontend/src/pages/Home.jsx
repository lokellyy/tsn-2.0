import React, { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchFeed, fetchTweets, setActiveTab } from '../store/slices/feedSlice.js';
import StoryBar from '../components/Stories/StoryBar.jsx';
import PostCard from '../components/Feed/PostCard.jsx';
import CreatePost from '../components/Feed/CreatePost.jsx';
import TweetBox from '../components/Feed/TweetBox.jsx';
import TweetCard from '../components/Feed/TweetCard.jsx';
import SuggestedUsers from '../components/Feed/SuggestedUsers.jsx';
import { Newspaper, MessageSquare, Loader2, Compass } from 'lucide-react';

const TABS = [
  { key: 'feed', label: 'Feed', icon: Newspaper },
  { key: 'tweets', label: 'Discuss', icon: MessageSquare },
];

export default function Home() {
  const dispatch = useDispatch();
  const { posts, tweets, loading, loadingTweets, page, totalPages, activeTab, isPersonalized } = useSelector((s) => s.feed);
  const loaderRef = useRef(null);

  useEffect(() => {
    dispatch(fetchFeed({ page: 1 }));
    dispatch(fetchTweets({ page: 1 }));
  }, [dispatch]);

  const handleObserver = useCallback((entries) => {
    const [entry] = entries;
    if (entry.isIntersecting && !loading && page < totalPages && activeTab === 'feed') {
      dispatch(fetchFeed({ page: page + 1 }));
    }
  }, [loading, page, totalPages, activeTab, dispatch]);

  useEffect(() => {
    const observer = new IntersectionObserver(handleObserver, { threshold: 0.1 });
    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => observer.disconnect();
  }, [handleObserver]);

  return (
    <div className="max-w-2xl mx-auto">
      <StoryBar />

      <div className="flex bg-white dark:bg-gray-800 rounded-2xl p-1 mb-4 shadow-sm border border-gray-100 dark:border-gray-700">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => dispatch(setActiveTab(key))}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${activeTab === key ? 'bg-primary-500 text-white shadow' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'feed' && (
        <>
          <CreatePost />

          {!isPersonalized && !loading && (
            <>
              <SuggestedUsers />
              <div className="flex items-center gap-2 px-1 mb-3">
                <Compass className="w-4 h-4 text-primary-500 flex-shrink-0" />
                <p className="text-sm text-gray-500">
                  Follow people to personalize your feed. Here's what's trending:
                </p>
              </div>
            </>
          )}

          {loading && posts.length === 0 ? (
            <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>
          ) : (
            <>
              {posts.map((post) => <PostCard key={post._id} post={post} />)}
              <div ref={loaderRef} className="flex justify-center py-6">
                {loading && <Loader2 className="w-6 h-6 animate-spin text-primary-500" />}
                {!loading && page >= totalPages && posts.length > 0 && (
                  <p className="text-gray-400 text-sm">You're all caught up!</p>
                )}
              </div>
            </>
          )}
        </>
      )}

      {activeTab === 'tweets' && (
        <>
          <TweetBox />
          {!isPersonalized && !loadingTweets && tweets.length > 0 && (
            <div className="flex items-center gap-2 px-1 mb-3">
              <Compass className="w-4 h-4 text-primary-500 flex-shrink-0" />
              <p className="text-sm text-gray-500">Trending discussions — follow people to see your personalized feed.</p>
            </div>
          )}
          {loadingTweets && tweets.length === 0 ? (
            <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>
          ) : (
            tweets.map((tweet) => <TweetCard key={tweet._id} tweet={tweet} />)
          )}
        </>
      )}
    </div>
  );
}
