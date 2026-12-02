import React, { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Paperclip, Smile, Phone, Video, ArrowLeft, Image, X, Reply, Camera } from 'lucide-react';
import { fetchMessages } from '../../store/slices/messagingSlice.js';
import CallWindow from './CallWindow.jsx';
import { emit, getSocket } from '../../services/socket.js';
import api from '../../services/api.js';
import { formatDistanceToNow } from 'date-fns';
import { useDropzone } from 'react-dropzone';

const EMOJIS = ['😀', '😂', '❤️', '🔥', '👍', '😮', '😢', '🎉', '👏', '🙏'];
const REACTION_EMOJIS = ['❤️', '😂', '😮', '😢', '😡', '👍'];

function SnapViewer({ src, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 7000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      onClick={onClose}
    >
      <img src={src} className="max-w-full max-h-full object-contain" alt="" />
      <div className="absolute top-6 right-6 text-white/60 text-sm">Tap anywhere to close · closes in 7s</div>
    </motion.div>
  );
}

function MessageBubble({ msg, isOwn, currentUserId, onReact, onReply, onViewSnap }) {
  const [showReactions, setShowReactions] = useState(false);

  const hasViewedSnap = msg.viewOnce && msg.viewedBy?.includes(currentUserId);
  const isUnviewedSnap = msg.viewOnce && !hasViewedSnap && !isOwn;
  const isSentSnap = msg.viewOnce && isOwn;

  if (msg.viewOnce) {
    return (
      <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-1`}>
        {isUnviewedSnap ? (
          <button
            onClick={() => onViewSnap(msg)}
            className="flex items-center gap-2 bg-yellow-400 hover:bg-yellow-500 text-white font-semibold px-4 py-2.5 rounded-2xl transition-all"
          >
            <Camera className="w-4 h-4" />
            Tap to view snap
          </button>
        ) : isSentSnap ? (
          <div className="flex items-center gap-2 bg-yellow-100 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400 px-4 py-2.5 rounded-2xl text-sm font-medium border border-yellow-200 dark:border-yellow-800">
            <Camera className="w-4 h-4" />
            {msg.viewedBy?.length > 0 ? 'Snap opened 👁️' : 'Snap sent 📸'}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-gray-400 px-4 py-2.5 rounded-2xl text-sm bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600">
            <Camera className="w-4 h-4" />
            Snap opened 👻
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'} mb-1 group`}>
      <div className="max-w-[75%] relative">
        {msg.replyTo && (
          <div className={`text-xs px-3 py-1 rounded-xl mb-0.5 opacity-60 border-l-2 border-primary-400 ${isOwn ? 'bg-primary-200 text-right' : 'bg-gray-200 dark:bg-gray-600'}`}>
            <span className="line-clamp-1">{msg.replyTo.text || `📎 ${msg.replyTo.type}`}</span>
          </div>
        )}

        <div
          className={`rounded-2xl px-3 py-2 ${isOwn ? 'bg-primary-500 text-white rounded-tr-sm' : 'bg-gray-100 dark:bg-gray-700 rounded-tl-sm'}`}
          onDoubleClick={() => setShowReactions(true)}
        >
          {msg.type === 'text' && <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>}
          {msg.type === 'image' && <img src={msg.mediaUrl} className="max-w-full rounded-xl" alt="" />}
          {msg.type === 'video' && <video src={msg.mediaUrl} className="max-w-full rounded-xl" controls />}
          {(msg.type === 'audio' || msg.type === 'voice') && <audio src={msg.mediaUrl} controls className="max-w-full" />}
          {msg.type === 'file' && <a href={msg.mediaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm underline"><Paperclip className="w-4 h-4" />{msg.fileName}</a>}

          {msg.reactions?.length > 0 && (
            <div className="flex flex-wrap gap-0.5 mt-1">
              {Object.entries(msg.reactions.reduce((acc, r) => { acc[r.emoji] = (acc[r.emoji] || 0) + 1; return acc; }, {})).map(([emoji, count]) => (
                <span key={emoji} className="bg-white/20 rounded-full px-1.5 py-0.5 text-xs">{emoji}{count > 1 && count}</span>
              ))}
            </div>
          )}
        </div>

        <div className={`hidden group-hover:flex items-center gap-1 absolute ${isOwn ? '-left-16 top-0' : '-right-16 top-0'}`}>
          <button onClick={() => setShowReactions(true)} className="w-7 h-7 bg-white dark:bg-gray-700 rounded-full shadow flex items-center justify-center text-sm">😊</button>
          <button onClick={() => onReply(msg)} className="w-7 h-7 bg-white dark:bg-gray-700 rounded-full shadow flex items-center justify-center">
            <Reply className="w-3 h-3" />
          </button>
        </div>

        {showReactions && (
          <div className={`absolute ${isOwn ? 'right-0' : 'left-0'} -top-10 flex gap-1 bg-white dark:bg-gray-800 rounded-full shadow-lg p-1.5 z-10`}>
            {REACTION_EMOJIS.map((e) => (
              <button key={e} onClick={() => { onReact(msg._id, e); setShowReactions(false); }} className="text-lg hover:scale-125 transition-transform">{e}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ChatWindow({ conversationId, onBack }) {
  const { user } = useSelector((s) => s.auth);
  const { conversations, messagesByConversation, typingUsers, onlineUsers } = useSelector((s) => s.messaging);
  const dispatch = useDispatch();
  const [text, setText] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [mediaFile, setMediaFile] = useState(null);
  const [mediaPreview, setMediaPreview] = useState(null);
  const [isSnap, setIsSnap] = useState(false);
  const [viewingSnap, setViewingSnap] = useState(null); // { src, messageId }
  const [activeCall, setActiveCall] = useState(null);
  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const inputRef = useRef(null);
  const snapInputRef = useRef(null);

  const conversation = conversations.find((c) => c._id === conversationId);
  const messages = messagesByConversation[conversationId] || [];
  const typingList = typingUsers[conversationId] || [];
  const other = conversation?.type === 'direct' ? conversation?.participants?.find((p) => p._id !== user?._id) : null;
  const isOtherOnline = other && onlineUsers.includes(other._id);

  const { getRootProps, getInputProps } = useDropzone({
    noClick: true, noKeyboard: true,
    onDrop: ([file]) => {
      setMediaFile(file); setIsSnap(false);
      const reader = new FileReader();
      reader.onload = (e) => setMediaPreview({ url: e.target.result, type: file.type });
      reader.readAsDataURL(file);
    },
  });

  useEffect(() => {
    dispatch(fetchMessages({ conversationId }));
    emit('message:read', { conversationId });
  }, [conversationId, dispatch]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleTyping = () => {
    emit('typing:start', { conversationId });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emit('typing:stop', { conversationId }), 2000);
  };

  const handleSnapSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setMediaFile(file);
    setIsSnap(true);
    const reader = new FileReader();
    reader.onload = (ev) => setMediaPreview({ url: ev.target.result, type: file.type });
    reader.readAsDataURL(file);
  };

  const sendMessage = async () => {
    if (!text.trim() && !mediaFile) return;

    if (mediaFile) {
      const formData = new FormData();
      formData.append('media', mediaFile);
      formData.append('type', mediaFile.type.startsWith('image/') ? 'image' : 'video');
      if (isSnap) formData.append('viewOnce', 'true');
      if (replyTo) formData.append('replyTo', replyTo._id);
      await api.post(`/messages/conversations/${conversationId}/messages`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }).catch(() => {});
      setMediaFile(null);
      setMediaPreview(null);
      setIsSnap(false);
    } else {
      emit('message:send', { conversationId, type: 'text', text: text.trim(), replyTo: replyTo?._id });
    }

    setText('');
    setReplyTo(null);
    emit('typing:stop', { conversationId });
  };

  const handleViewSnap = async (msg) => {
    setViewingSnap({ src: msg.mediaUrl, messageId: msg._id });
    try {
      await api.post(`/messages/${msg._id}/view-snap`);
    } catch {}
  };

  const handleCloseSnap = () => setViewingSnap(null);

  const handleReact = (messageId, emoji) => emit('message:react', { messageId, emoji });
  const handleCall = (callType) => { if (other) setActiveCall({ callType, remoteUser: other }); };

  return (
    <div className="flex flex-col h-full" {...getRootProps()}>
      <input {...getInputProps()} />

      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-700">
        <button onClick={onBack} className="md:hidden p-1 -ml-1"><ArrowLeft className="w-5 h-5" /></button>

        <div className="relative">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200">
            {conversation?.type === 'group' ? (
              <div className="w-full h-full bg-gradient-to-br from-primary-400 to-purple-500 flex items-center justify-center text-white font-bold">{conversation.name?.[0]}</div>
            ) : other?.avatar ? (
              <img src={other.avatar} className="w-full h-full object-cover" alt="" />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-gray-500">{other?.displayName?.[0]}</div>
            )}
          </div>
          {isOtherOnline && <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 border-2 border-white rounded-full" />}
        </div>

        <div className="flex-1">
          <p className="font-semibold text-sm">{conversation?.type === 'group' ? conversation?.name : other?.displayName}</p>
          <p className="text-xs text-gray-500">{isOtherOnline ? 'Online' : other?.lastActive ? `Active ${formatDistanceToNow(new Date(other.lastActive), { addSuffix: true })}` : ''}</p>
        </div>

        <div className="flex gap-1">
          <button onClick={() => handleCall('voice')} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <Phone className="w-5 h-5 text-primary-500" />
          </button>
          <button onClick={() => handleCall('video')} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <Video className="w-5 h-5 text-primary-500" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        {messages.map((msg, i) => {
          if (msg.isDeleted) return <div key={msg._id} className="text-center text-xs text-gray-400 italic py-1">Message deleted</div>;
          const isOwn = msg.sender?._id === user?._id || msg.sender === user?._id;
          const showAvatar = !isOwn && (i === 0 || messages[i - 1]?.sender?._id !== msg.sender?._id);

          return (
            <div key={msg._id}>
              {!isOwn && showAvatar && (
                <div className="flex items-center gap-1.5 mb-0.5">
                  <div className="w-6 h-6 rounded-full overflow-hidden bg-gray-200">
                    {msg.sender?.avatar && <img src={msg.sender.avatar} className="w-full h-full object-cover" alt="" />}
                  </div>
                  <span className="text-xs text-gray-500">{msg.sender?.displayName}</span>
                </div>
              )}
              <MessageBubble
                msg={msg}
                isOwn={isOwn}
                currentUserId={user?._id}
                onReact={handleReact}
                onReply={setReplyTo}
                onViewSnap={handleViewSnap}
              />
            </div>
          );
        })}

        {typingList.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-gray-400 py-1">
            <div className="flex gap-0.5">
              {[0, 0.2, 0.4].map((d) => <div key={d} className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-pulse-dot" style={{ animationDelay: `${d}s` }} />)}
            </div>
            typing...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div className="mx-4 mb-1 px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-xl flex items-center justify-between">
          <div className="text-xs text-gray-600 dark:text-gray-400 truncate">
            <span className="font-semibold text-primary-500">Replying to {replyTo.sender?.displayName}</span>
            <span className="ml-1">{replyTo.text || `📎 ${replyTo.type}`}</span>
          </div>
          <button onClick={() => setReplyTo(null)}><X className="w-4 h-4 text-gray-400" /></button>
        </div>
      )}

      {/* Media/Snap preview */}
      {mediaPreview && (
        <div className="mx-4 mb-2 relative w-28">
          <div className={`rounded-xl overflow-hidden border-2 ${isSnap ? 'border-yellow-400' : 'border-transparent'}`}>
            <img src={mediaPreview.url} className="w-full h-28 object-cover" alt="" />
          </div>
          {isSnap && (
            <div className="absolute top-1 left-1 bg-yellow-400 text-white text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
              <Camera className="w-3 h-3" /> Snap
            </div>
          )}
          <button
            onClick={() => { setMediaFile(null); setMediaPreview(null); setIsSnap(false); }}
            className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Input */}
      <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 flex items-end gap-2">
        <div className="flex gap-1">
          {/* Snap button */}
          <button
            onClick={() => snapInputRef.current?.click()}
            className="p-2 rounded-full hover:bg-yellow-50 dark:hover:bg-yellow-900/20 text-yellow-500 transition-colors"
            title="Send a Snap (disappears after viewing)"
          >
            <Camera className="w-5 h-5" />
          </button>
          <input ref={snapInputRef} type="file" className="hidden" accept="image/*" onChange={handleSnapSelect} />

          {/* Regular image */}
          <label className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer">
            <Image className="w-5 h-5 text-gray-500" />
            <input type="file" className="hidden" accept="image/*,video/*" onChange={(e) => {
              const file = e.target.files[0];
              if (file) {
                setMediaFile(file); setIsSnap(false);
                const reader = new FileReader();
                reader.onload = (ev) => setMediaPreview({ url: ev.target.result, type: file.type });
                reader.readAsDataURL(file);
              }
            }} />
          </label>

          <button onClick={() => setShowEmojis(!showEmojis)} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <Smile className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 bg-gray-100 dark:bg-gray-700 rounded-2xl px-4 py-2">
          <textarea
            ref={inputRef}
            className="w-full bg-transparent text-sm resize-none focus:outline-none max-h-24"
            placeholder="Message..."
            rows={1}
            value={text}
            onChange={(e) => { setText(e.target.value); handleTyping(); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
          />
        </div>

        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={sendMessage}
          disabled={!text.trim() && !mediaFile}
          className="w-10 h-10 bg-primary-500 rounded-full flex items-center justify-center text-white disabled:opacity-50 flex-shrink-0"
        >
          <Send className="w-4 h-4" />
        </motion.button>
      </div>

      {/* Emoji picker */}
      {showEmojis && (
        <div className="absolute bottom-20 left-4 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-3 flex flex-wrap gap-2 w-64 z-10">
          {EMOJIS.map((e) => (
            <button key={e} onClick={() => { setText((t) => t + e); setShowEmojis(false); inputRef.current?.focus(); }} className="text-2xl hover:scale-125 transition-transform">{e}</button>
          ))}
        </div>
      )}

      {/* Snap fullscreen viewer */}
      <AnimatePresence>
        {viewingSnap && <SnapViewer src={viewingSnap.src} onClose={handleCloseSnap} />}
      </AnimatePresence>

      {/* Active call window */}
      <AnimatePresence>
        {activeCall && (
          <CallWindow
            callType={activeCall.callType}
            remoteUser={activeCall.remoteUser}
            conversationId={conversationId}
            isIncoming={false}
            onClose={() => setActiveCall(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
