import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api.js';

export const fetchConversations = createAsyncThunk('messaging/fetchConversations', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/messages/conversations');
    return res.data.conversations;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

export const fetchMessages = createAsyncThunk('messaging/fetchMessages', async ({ conversationId, before }, { rejectWithValue }) => {
  try {
    const params = before ? `?before=${before}` : '';
    const res = await api.get(`/messages/conversations/${conversationId}/messages${params}`);
    return { conversationId, messages: res.data.messages, loadMore: !!before };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

export const createConversation = createAsyncThunk('messaging/createConversation', async (data, { rejectWithValue }) => {
  try {
    const res = await api.post('/messages/conversations', data);
    return res.data.conversation;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

const messagingSlice = createSlice({
  name: 'messaging',
  initialState: {
    conversations: [],
    activeConversationId: null,
    messagesByConversation: {},
    loading: false,
    typingUsers: {}, // conversationId -> [userIds]
    onlineUsers: [],
    incomingCall: null,
    activeCall: null,
  },
  reducers: {
    setActiveConversation: (state, action) => { state.activeConversationId = action.payload; },
    addMessage: (state, action) => {
      const { conversationId, message } = action.payload;
      if (!state.messagesByConversation[conversationId]) {
        state.messagesByConversation[conversationId] = [];
      }
      const existing = state.messagesByConversation[conversationId].find((m) => m._id === message._id);
      if (!existing) {
        state.messagesByConversation[conversationId].push(message);
      }
      // Update conversation last message
      const conv = state.conversations.find((c) => c._id === conversationId);
      if (conv) {
        conv.lastMessage = message;
        conv.lastMessageAt = message.createdAt;
      }
    },
    deleteMessage: (state, action) => {
      const { conversationId, messageId } = action.payload;
      if (state.messagesByConversation[conversationId]) {
        state.messagesByConversation[conversationId] = state.messagesByConversation[conversationId]
          .filter((m) => m._id !== messageId);
      }
    },
    updateMessageReactions: (state, action) => {
      const { conversationId, messageId, reactions } = action.payload;
      const messages = state.messagesByConversation[conversationId];
      if (messages) {
        const msg = messages.find((m) => m._id === messageId);
        if (msg) msg.reactions = reactions;
      }
    },
    setTyping: (state, action) => {
      const { conversationId, userId, isTyping } = action.payload;
      if (!state.typingUsers[conversationId]) state.typingUsers[conversationId] = [];
      if (isTyping) {
        if (!state.typingUsers[conversationId].includes(userId)) {
          state.typingUsers[conversationId].push(userId);
        }
      } else {
        state.typingUsers[conversationId] = state.typingUsers[conversationId].filter((id) => id !== userId);
      }
    },
    setUserOnline: (state, action) => {
      const { userId } = action.payload;
      if (!state.onlineUsers.includes(userId)) state.onlineUsers.push(userId);
    },
    setUserOffline: (state, action) => {
      state.onlineUsers = state.onlineUsers.filter((id) => id !== action.payload.userId);
    },
    setIncomingCall: (state, action) => { state.incomingCall = action.payload; },
    setActiveCall: (state, action) => { state.activeCall = action.payload; },
    clearCall: (state) => { state.incomingCall = null; state.activeCall = null; },
    prependConversation: (state, action) => {
      const exists = state.conversations.find((c) => c._id === action.payload._id);
      if (!exists) state.conversations.unshift(action.payload);
    },
    markSnapViewed: (state, action) => {
      const { conversationId, messageId, viewedBy } = action.payload;
      const messages = state.messagesByConversation[conversationId];
      if (messages) {
        const msg = messages.find((m) => m._id === messageId);
        if (msg) msg.viewedBy = viewedBy;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchConversations.pending, (state) => { state.loading = true; })
      .addCase(fetchConversations.fulfilled, (state, action) => { state.loading = false; state.conversations = action.payload; })
      .addCase(fetchConversations.rejected, (state) => { state.loading = false; })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        const { conversationId, messages, loadMore } = action.payload;
        if (loadMore) {
          state.messagesByConversation[conversationId] = [
            ...messages,
            ...(state.messagesByConversation[conversationId] || []),
          ];
        } else {
          state.messagesByConversation[conversationId] = messages;
        }
      })
      .addCase(createConversation.fulfilled, (state, action) => {
        const exists = state.conversations.find((c) => c._id === action.payload._id);
        if (!exists) state.conversations.unshift(action.payload);
        state.activeConversationId = action.payload._id;
      });
  },
});

export const {
  setActiveConversation, addMessage, deleteMessage, updateMessageReactions,
  setTyping, setUserOnline, setUserOffline, setIncomingCall, setActiveCall,
  clearCall, prependConversation, markSnapViewed,
} = messagingSlice.actions;
export default messagingSlice.reducer;
