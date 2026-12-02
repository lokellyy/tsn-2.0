import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { formatDistanceToNow } from 'date-fns';
import { Search, Edit, Plus } from 'lucide-react';
import NewConversationModal from './NewConversationModal.jsx';

export default function ConversationList({ onSelect, activeId }) {
  const { user } = useSelector((s) => s.auth);
  const { conversations, onlineUsers } = useSelector((s) => s.messaging);
  const [search, setSearch] = useState('');
  const [newConvOpen, setNewConvOpen] = useState(false);

  const filtered = conversations.filter((c) => {
    if (!search) return true;
    if (c.type === 'group') return c.name?.toLowerCase().includes(search.toLowerCase());
    const other = c.participants?.find((p) => p._id !== user?._id);
    return other?.displayName?.toLowerCase().includes(search.toLowerCase()) ||
           other?.username?.toLowerCase().includes(search.toLowerCase());
  });

  const getOtherParticipant = (conv) => conv.participants?.find((p) => p._id !== user?._id);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-100 dark:border-gray-700">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-lg">Messages</h2>
          <button onClick={() => setNewConvOpen(true)} className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white">
            <Edit className="w-4 h-4" />
          </button>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            className="w-full bg-gray-100 dark:bg-gray-700 rounded-full pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="Search messages..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">
            No conversations yet
            <br />
            <button onClick={() => setNewConvOpen(true)} className="text-primary-500 font-medium mt-2">Start a chat</button>
          </div>
        ) : (
          filtered.map((conv) => {
            const other = getOtherParticipant(conv);
            const isOnline = other && onlineUsers.includes(other._id);
            const isActive = conv._id === activeId;
            const lastMsg = conv.lastMessage;

            return (
              <button
                key={conv._id}
                onClick={() => onSelect(conv._id)}
                className={`w-full flex items-center gap-3 px-4 py-3 transition-colors ${isActive ? 'bg-primary-50 dark:bg-primary-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}
              >
                {/* Avatar */}
                <div className="relative flex-shrink-0">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-200">
                    {conv.type === 'group' ? (
                      <div className="w-full h-full bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center text-white font-bold text-lg">
                        {conv.name?.[0]?.toUpperCase() || 'G'}
                      </div>
                    ) : other?.avatar ? (
                      <img src={other.avatar} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">
                        {other?.displayName?.[0]}
                      </div>
                    )}
                  </div>
                  {isOnline && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm truncate">{conv.type === 'group' ? conv.name : other?.displayName}</p>
                    {conv.lastMessageAt && (
                      <span className="text-xs text-gray-400 flex-shrink-0 ml-2">
                        {formatDistanceToNow(new Date(conv.lastMessageAt), { addSuffix: false })}
                      </span>
                    )}
                  </div>
                  {lastMsg && (
                    <p className="text-xs text-gray-500 truncate">
                      {lastMsg.sender?._id === user?._id || lastMsg.sender === user?._id ? 'You: ' : ''}
                      {lastMsg.type === 'text' ? lastMsg.text : `📎 ${lastMsg.type}`}
                    </p>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>

      {newConvOpen && <NewConversationModal onClose={() => setNewConvOpen(false)} />}
    </div>
  );
}
