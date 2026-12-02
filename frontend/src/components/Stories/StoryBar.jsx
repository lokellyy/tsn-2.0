import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Plus, Loader2 } from 'lucide-react';
import api from '../../services/api.js';
import StoryViewer from './StoryViewer.jsx';
import CreateStoryModal from './CreateStoryModal.jsx';

export default function StoryBar() {
  const { user } = useSelector((s) => s.auth);
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState(null); // { authorIndex, itemIndex }
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.get('/stories/feed').then((res) => {
      setStories(res.data.stories || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const myStories = stories.find((s) => s.author._id === user?._id || s.author.username === user?.username);

  const handleView = (authorIndex) => setViewing({ authorIndex, itemIndex: 0 });

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-3 mb-4 scrollbar-none" style={{ scrollbarWidth: 'none' }}>
        {/* Add story */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0">
          {myStories ? (
            <button onClick={() => handleView(stories.findIndex((s) => s.author._id === user?._id || s.author.username === user?.username))} className="relative">
              <div className="story-ring">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-gray-200">
                  {user?.avatar ? <img src={user.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{user?.displayName?.[0]}</div>}
                </div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); setCreating(true); }} className="absolute bottom-0 right-0 w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center text-white border-2 border-white">
                <Plus className="w-3 h-3" />
              </button>
            </button>
          ) : (
            <button onClick={() => setCreating(true)} className="relative">
              <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-dashed border-gray-300 flex items-center justify-center bg-gray-50 dark:bg-gray-800">
                {user?.avatar ? <img src={user.avatar} className="w-full h-full object-cover opacity-50" alt="" /> : <Plus className="w-6 h-6 text-gray-400" />}
              </div>
              <div className="absolute bottom-0 right-0 w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center text-white border-2 border-white">
                <Plus className="w-3 h-3" />
              </div>
            </button>
          )}
          <span className="text-xs text-gray-500 truncate w-16 text-center">Your Story</span>
        </div>

        {/* Friend stories */}
        {loading ? (
          <div className="flex items-center px-4"><Loader2 className="w-5 h-5 animate-spin text-primary-500" /></div>
        ) : (
          stories.map((group, i) => {
            if (group.author._id === user?._id || group.author.username === user?.username) return null;
            const viewed = group.stories.every((s) => s.items.every((item) => item.views?.some((v) => v.user === user?._id)));
            return (
              <div key={group.author._id} className="flex flex-col items-center gap-1 flex-shrink-0">
                <button onClick={() => handleView(i)}>
                  <div className={viewed ? 'p-0.5' : 'story-ring'}>
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-gray-200">
                      {group.author.avatar ? <img src={group.author.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{group.author.displayName[0]}</div>}
                    </div>
                  </div>
                </button>
                <span className="text-xs text-gray-500 truncate w-16 text-center">{group.author.displayName.split(' ')[0]}</span>
              </div>
            );
          })
        )}
      </div>

      {viewing !== null && (
        <StoryViewer
          stories={stories}
          startIndex={viewing.authorIndex}
          onClose={() => setViewing(null)}
        />
      )}

      {creating && <CreateStoryModal onClose={() => setCreating(false)} onCreated={(story) => { setStories((prev) => { const idx = prev.findIndex((s) => s.author._id === story.author._id); if (idx >= 0) { const updated = [...prev]; updated[idx] = { ...updated[idx], stories: [story] }; return updated; } return [{ author: story.author, stories: [story] }, ...prev]; }); setCreating(false); }} />}
    </>
  );
}
