import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api.js';

export const fetchFeed = createAsyncThunk('feed/fetchFeed', async ({ page = 1 } = {}, { rejectWithValue }) => {
  try {
    const res = await api.get(`/posts/feed?page=${page}`);
    return { ...res.data, page };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

export const fetchTweets = createAsyncThunk('feed/fetchTweets', async ({ page = 1 } = {}, { rejectWithValue }) => {
  try {
    const res = await api.get(`/posts/tweets?page=${page}`);
    return { ...res.data, page };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

export const createPost = createAsyncThunk('feed/createPost', async (formData, { rejectWithValue }) => {
  try {
    const res = await api.post('/posts', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
    return res.data.post;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

export const toggleLike = createAsyncThunk('feed/toggleLike', async (postId, { rejectWithValue }) => {
  try {
    const res = await api.post(`/posts/${postId}/like`);
    return { postId, ...res.data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

const feedSlice = createSlice({
  name: 'feed',
  initialState: {
    posts: [],
    tweets: [],
    loading: false,
    loadingTweets: false,
    error: null,
    page: 1,
    totalPages: 1,
    activeTab: 'feed',
    isPersonalized: true,
  },
  reducers: {
    setActiveTab: (state, action) => { state.activeTab = action.payload; },
    prependPost: (state, action) => { state.posts.unshift(action.payload); },
    updatePost: (state, action) => {
      const idx = state.posts.findIndex((p) => p._id === action.payload._id);
      if (idx !== -1) state.posts[idx] = action.payload;
    },
    removePost: (state, action) => {
      state.posts = state.posts.filter((p) => p._id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchFeed.pending, (state) => { state.loading = true; })
      .addCase(fetchFeed.fulfilled, (state, action) => {
        state.loading = false;
        state.posts = action.payload.page === 1 ? action.payload.posts : [...state.posts, ...action.payload.posts];
        state.page = action.payload.page;
        state.totalPages = action.payload.totalPages;
        state.isPersonalized = action.payload.isPersonalized ?? true;
      })
      .addCase(fetchFeed.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      .addCase(fetchTweets.pending, (state) => { state.loadingTweets = true; })
      .addCase(fetchTweets.fulfilled, (state, action) => {
        state.loadingTweets = false;
        state.tweets = action.payload.page === 1 ? action.payload.tweets : [...state.tweets, ...action.payload.tweets];
      })
      .addCase(fetchTweets.rejected, (state, action) => { state.loadingTweets = false; })
      .addCase(createPost.fulfilled, (state, action) => { state.posts.unshift(action.payload); })
      .addCase(toggleLike.fulfilled, (state, action) => {
        const { postId, liked, count } = action.payload;
        const post = state.posts.find((p) => p._id === postId);
        if (post) {
          post.likedByMe = liked;
          post.likes = liked
            ? [...(post.likes || []), 'me']
            : (post.likes || []).slice(0, -1);
        }
      });
  },
});

export const { setActiveTab, prependPost, updatePost, removePost } = feedSlice.actions;
export default feedSlice.reducer;
