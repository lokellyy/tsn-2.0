import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { UserPlus, Check } from 'lucide-react';
import api from '../../services/api.js';

export default function SuggestedUsers() {
  const { user } = useSelector((s) => s.auth);
  const [suggestions, setSuggestions] = useState([]);
  const [followed, setFollowed] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    api.get(`/users/${user._id}/suggestions`)
      .then((res) => setSuggestions(res.data.suggestions || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const handleFollow = async (targetId) => {
    try {
      const res = await api.post(`/users/${targetId}/follow`);
      setFollowed((prev) => ({ ...prev, [targetId]: res.data.following }));
    } catch {}
  };

  if (loading || suggestions.length === 0) return null;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 p-4 mb-4">
      <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3">People to follow</h3>
      <div className="space-y-3">
        {suggestions.slice(0, 5).map((u) => (
          <div key={u._id} className="flex items-center gap-3">
            <Link to={`/${u.username}`} className="flex-shrink-0">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-200">
                {u.avatar ? (
                  <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-sm">
                    {u.displayName?.[0]?.toUpperCase()}
                  </div>
                )}
              </div>
            </Link>
            <div className="flex-1 min-w-0">
              <Link to={`/${u.username}`} className="text-sm font-semibold truncate block hover:underline">
                {u.displayName}
              </Link>
              <p className="text-xs text-gray-500 truncate">@{u.username}</p>
            </div>
            <button
              onClick={() => handleFollow(u._id)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                followed[u._id]
                  ? 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                  : 'bg-primary-500 text-white hover:bg-primary-600'
              }`}
            >
              {followed[u._id] ? <Check className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
              {followed[u._id] ? 'Following' : 'Follow'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
