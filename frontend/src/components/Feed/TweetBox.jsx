import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { createPost } from '../../store/slices/feedSlice.js';
import { toast } from 'react-toastify';
import { Loader2 } from 'lucide-react';

const MAX_CHARS = 280;

export default function TweetBox() {
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const remaining = MAX_CHARS - text.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    const formData = new FormData();
    formData.append('type', 'tweet');
    formData.append('text', text);
    const result = await dispatch(createPost(formData));
    if (!result.error) { setText(''); toast.success('Tweet posted!'); }
    else toast.error(result.payload || 'Failed to post');
    setLoading(false);
  };

  return (
    <div className="card p-4 mb-4">
      <div className="flex gap-3">
        <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
          {user?.avatar ? <img src={user.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{user?.displayName?.[0]}</div>}
        </div>
        <form onSubmit={handleSubmit} className="flex-1">
          <textarea
            className="w-full bg-transparent text-sm focus:outline-none resize-none placeholder-gray-400"
            placeholder="What's happening?"
            rows={2}
            value={text}
            onChange={(e) => e.target.value.length <= MAX_CHARS && setText(e.target.value)}
          />
          <div className="flex items-center justify-between mt-2 border-t border-gray-100 dark:border-gray-700 pt-2">
            <div className={`text-xs font-medium ${remaining < 20 ? remaining < 0 ? 'text-red-500' : 'text-yellow-500' : 'text-gray-400'}`}>
              {remaining} chars left
            </div>
            <button type="submit" disabled={loading || !text.trim() || remaining < 0} className="btn-primary text-sm px-5 py-1.5">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Tweet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
