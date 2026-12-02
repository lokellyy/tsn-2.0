import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api.js';

export const fetchCurrentUser = createAsyncThunk('auth/fetchCurrentUser', async (_, { getState, rejectWithValue }) => {
  try {
    const { token } = getState().auth;
    if (!token) return rejectWithValue('No token');
    const res = await api.get('/users/me');
    return res.data.user;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || err.message);
  }
});

export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/login', credentials);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Login failed');
  }
});

export const register = createAsyncThunk('auth/register', async (data, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/register', data);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Registration failed');
  }
});

// Clears the session locally first, then tells the server (best effort).
export const logout = createAsyncThunk('auth/logout', async (_, { getState, dispatch }) => {
  const { refreshToken } = getState().auth;
  dispatch(authSlice.actions.sessionExpired());
  try {
    await api.post('/auth/logout', { refreshToken }, { _skipAuthRefresh: true });
  } catch {}
});

const clearSession = (state) => {
  state.user = null;
  state.token = null;
  state.refreshToken = null;
  state.loading = false;
};

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, token: null, refreshToken: null, loading: false, error: null },
  reducers: {
    setToken: (state, action) => { state.token = action.payload; },
    tokensRefreshed: (state, action) => {
      state.token = action.payload.accessToken;
      if (action.payload.refreshToken) state.refreshToken = action.payload.refreshToken;
    },
    sessionExpired: clearSession,
    updateUser: (state, action) => { state.user = { ...state.user, ...action.payload }; },
    clearError: (state) => { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => { state.loading = true; })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => { state.user = action.payload; state.loading = false; })
      .addCase(fetchCurrentUser.rejected, (state) => { state.loading = false; })
      .addCase(login.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.accessToken;
        state.refreshToken = action.payload.refreshToken;
        state.user = action.payload.user;
      })
      .addCase(login.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      .addCase(register.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(register.fulfilled, (state, action) => {
        state.loading = false;
        state.token = action.payload.accessToken;
        state.refreshToken = action.payload.refreshToken;
        state.user = action.payload.user;
      })
      .addCase(register.rejected, (state, action) => { state.loading = false; state.error = action.payload; })
      .addCase(logout.fulfilled, clearSession);
  },
});

export const { setToken, tokensRefreshed, sessionExpired, updateUser, clearError } = authSlice.actions;
export default authSlice.reducer;
