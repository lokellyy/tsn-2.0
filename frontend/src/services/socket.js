import { io } from 'socket.io-client';
import { store } from '../store/index.js';
import { addMessage, setTyping, setUserOnline, setUserOffline, setIncomingCall, clearCall, updateMessageReactions, deleteMessage, markSnapViewed } from '../store/slices/messagingSlice.js';
import { addNotification } from '../store/slices/notificationSlice.js';
import { API_URL } from './config.js';

let socket = null;

export const connectSocket = (token) => {
  if (socket?.connected) return socket;

  socket = io(API_URL || '/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
  });

  socket.on('connect', () => console.log('Socket connected:', socket.id));
  socket.on('disconnect', (reason) => console.log('Socket disconnected:', reason));
  socket.on('connect_error', (err) => console.error('Socket error:', err.message));

  // Messaging
  socket.on('message:new', (message) => {
    store.dispatch(addMessage({ conversationId: message.conversation, message }));
  });

  socket.on('message:deleted', ({ messageId, conversationId }) => {
    store.dispatch(deleteMessage({ conversationId, messageId }));
  });

  socket.on('message:reacted', ({ messageId, reactions, conversationId }) => {
    const convId = conversationId || store.getState().messaging.activeConversationId;
    if (convId) store.dispatch(updateMessageReactions({ conversationId: convId, messageId, reactions }));
  });

  // Typing
  socket.on('typing:start', ({ userId, conversationId }) => {
    store.dispatch(setTyping({ conversationId, userId, isTyping: true }));
  });
  socket.on('typing:stop', ({ userId, conversationId }) => {
    store.dispatch(setTyping({ conversationId, userId, isTyping: false }));
  });

  // Online status
  socket.on('user:online', ({ userId }) => store.dispatch(setUserOnline({ userId })));
  socket.on('user:offline', ({ userId }) => store.dispatch(setUserOffline({ userId })));

  // Notifications
  socket.on('notification:new', (notification) => {
    store.dispatch(addNotification(notification));
  });

  // Calls
  socket.on('call:incoming', (callData) => {
    store.dispatch(setIncomingCall(callData));
  });
  socket.on('snap:viewed', ({ messageId, viewedBy }) => {
    // find which conversation this message belongs to (best effort from cached state)
    const state = store.getState().messaging;
    for (const [convId, msgs] of Object.entries(state.messagesByConversation)) {
      if (msgs.find((m) => m._id === messageId)) {
        store.dispatch(markSnapViewed({ conversationId: convId, messageId, viewedBy }));
        break;
      }
    }
  });

  socket.on('call:ended', () => store.dispatch(clearCall()));
  socket.on('call:declined', () => store.dispatch(clearCall()));

  return socket;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};

export const getSocket = () => socket;

export const emit = (event, data) => {
  if (socket?.connected) socket.emit(event, data);
};
