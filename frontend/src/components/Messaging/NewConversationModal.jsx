import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { X, Search, Loader2, Users } from 'lucide-react';
import { createConversation } from '../../store/slices/messagingSlice.js';
import api from '../../services/api.js';
import { useNavigate } from 'react-router-dom';

export default function NewConversationModal({ onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [groupName, setGroupName] = useState('');

  const handleSearch = async (q) => {
    setSearch(q);
    if (!q.trim()) { setResults([]); return; }
    const res = await api.get(`/search?q=${q}&type=people`).catch(() => ({ data: { results: {} } }));
    setResults(res.data.results.people || []);
  };

  const toggleSelect = (user) => {
    setSelected((prev) => prev.find((u) => u._id === user._id) ? prev.filter((u) => u._id !== user._id) : [...prev, user]);
  };

  const handleStart = async () => {
    if (selected.length === 0) return;
    setLoading(true);
    const isGroup = selected.length > 1;
    const result = await dispatch(createConversation(
      isGroup
        ? { isGroup: true, participantIds: selected.map((u) => u._id), name: groupName || selected.map((u) => u.displayName).join(', ') }
        : { participantId: selected[0]._id }
    ));
    setLoading(false);
    if (!result.error) {
      navigate(`/messages/${result.payload._id}`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <h3 className="font-bold">New Message</h3>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>

        {selected.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-4 pt-3">
            {selected.map((u) => (
              <span key={u._id} className="flex items-center gap-1 bg-primary-100 text-primary-700 rounded-full pl-2 pr-1 py-1 text-xs font-medium">
                {u.displayName}
                <button onClick={() => toggleSelect(u)} className="w-4 h-4 bg-primary-200 rounded-full flex items-center justify-center"><X className="w-2.5 h-2.5" /></button>
              </span>
            ))}
          </div>
        )}

        <div className="p-4">
          {selected.length > 1 && (
            <input className="input mb-3 text-sm" placeholder="Group name (optional)" value={groupName} onChange={(e) => setGroupName(e.target.value)} />
          )}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input className="w-full bg-gray-100 dark:bg-gray-700 rounded-full pl-9 pr-4 py-2 text-sm focus:outline-none" placeholder="Search people..." value={search} onChange={(e) => handleSearch(e.target.value)} autoFocus />
          </div>

          <div className="mt-3 max-h-48 overflow-y-auto">
            {results.map((user) => {
              const isSelected = selected.find((u) => u._id === user._id);
              return (
                <button key={user._id} onClick={() => toggleSelect(user)} className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-colors ${isSelected ? 'bg-primary-50 dark:bg-primary-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                    {user.avatar ? <img src={user.avatar} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-xs">{user.displayName[0]}</div>}
                  </div>
                  <div className="text-left flex-1">
                    <p className="text-sm font-semibold">{user.displayName}</p>
                    <p className="text-xs text-gray-500">@{user.username}</p>
                  </div>
                  {isSelected && <div className="w-5 h-5 bg-primary-500 rounded-full flex items-center justify-center text-white text-xs">✓</div>}
                </button>
              );
            })}
          </div>

          <button onClick={handleStart} disabled={loading || selected.length === 0} className="btn-primary w-full py-3 mt-4">
            {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : selected.length > 1 ? <><Users className="w-4 h-4 inline mr-1" />Create Group</> : 'Start Chat'}
          </button>
        </div>
      </div>
    </div>
  );
}
