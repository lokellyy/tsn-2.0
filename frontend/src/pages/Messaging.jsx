import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { fetchConversations, setActiveConversation } from '../store/slices/messagingSlice.js';
import ConversationList from '../components/Messaging/ConversationList.jsx';
import ChatWindow from '../components/Messaging/ChatWindow.jsx';
import IncomingCall from '../components/Messaging/IncomingCall.jsx';
import { MessageSquare } from 'lucide-react';

export default function Messaging() {
  const { conversationId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { conversations, activeConversationId, incomingCall } = useSelector((s) => s.messaging);
  const [showList, setShowList] = useState(!conversationId);

  useEffect(() => {
    dispatch(fetchConversations());
  }, [dispatch]);

  useEffect(() => {
    if (conversationId) {
      dispatch(setActiveConversation(conversationId));
      setShowList(false);
    }
  }, [conversationId, dispatch]);

  const handleSelectConversation = (id) => {
    dispatch(setActiveConversation(id));
    navigate(`/messages/${id}`);
    setShowList(false);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] -m-4 overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
      {/* Conversation List - always visible on desktop, toggle on mobile */}
      <div className={`${showList ? 'flex' : 'hidden'} md:flex w-full md:w-80 flex-col border-r border-gray-200 dark:border-gray-700 flex-shrink-0`}>
        <ConversationList onSelect={handleSelectConversation} activeId={activeConversationId} />
      </div>

      {/* Chat Area */}
      <div className={`${!showList ? 'flex' : 'hidden'} md:flex flex-1 flex-col`}>
        {activeConversationId ? (
          <ChatWindow conversationId={activeConversationId} onBack={() => setShowList(true)} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
            <MessageSquare className="w-16 h-16 mb-4 opacity-30" />
            <p className="font-semibold text-lg">Your Messages</p>
            <p className="text-sm">Select a conversation or start a new one</p>
          </div>
        )}
      </div>

      {/* Incoming call overlay */}
      {incomingCall && <IncomingCall callData={incomingCall} />}
    </div>
  );
}
