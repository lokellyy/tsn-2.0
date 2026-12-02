import axios from 'axios';
import { tokensRefreshed, sessionExpired } from '../store/slices/authSlice.js';
import { API_URL } from './config.js';

let _store;
export const injectStore = (store) => { _store = store; };

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
});

// Attach auth token
api.interceptors.request.use((config) => {
  const { token } = _store.getState().auth;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A 401 from these means "wrong credentials" or "session already gone",
// never "try refreshing", or a failed refresh would trigger another refresh.
const AUTH_ROUTES = /\/auth\/(login|register|refresh|logout)$/;

// One refresh at a time. Refresh tokens rotate on use, so parallel 401s must
// share a single refresh instead of each spending the same token.
let refreshing = null;
function refreshAccessToken() {
  if (!refreshing) {
    const { refreshToken } = _store.getState().auth;
    refreshing = (refreshToken
      ? api.post('/auth/refresh', { refreshToken }, { _skipAuthRefresh: true })
      : Promise.reject(new Error('No refresh token')))
      .then((res) => {
        // Keep the rotated refresh token too, or the next refresh would fail.
        _store.dispatch(tokensRefreshed(res.data));
        return res.data.accessToken;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

// Handle token expiry with refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const canRefresh = original && !original._retry && !original._skipAuthRefresh && !AUTH_ROUTES.test(original.url || '');
    if (error.response?.status === 401 && canRefresh) {
      original._retry = true;
      try {
        const accessToken = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        // Clear the session synchronously (so the persisted state is clean) and
        // let the router send the user to /auth. No full page reload: reloading
        // with a stale token still in storage is what caused the reload loop.
        if (_store.getState().auth.token || _store.getState().auth.refreshToken) {
          _store.dispatch(sessionExpired());
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
