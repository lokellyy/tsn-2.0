import axios from 'axios';
import { setToken, logout } from '../store/slices/authSlice.js';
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

// Handle token expiry with refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const { refreshToken } = _store.getState().auth;
        if (!refreshToken) throw new Error('No refresh token');
        const res = await axios.post(`${API_URL}/api/auth/refresh`, { refreshToken });
        _store.dispatch(setToken(res.data.accessToken));
        original.headers.Authorization = `Bearer ${res.data.accessToken}`;
        return api(original);
      } catch {
        _store.dispatch(logout());
        window.location.href = '/auth';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
