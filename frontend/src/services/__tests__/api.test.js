import axios, { AxiosError } from 'axios';
import { configureStore } from '@reduxjs/toolkit';
import authReducer from '../../store/slices/authSlice.js';
import api, { injectStore } from '../api.js';

// A fake server: each test sets `routes` to decide what every request returns.
let routes;
let calls;
async function fakeAdapter(config) {
  const path = config.url.replace(/^.*\/api/, '');
  calls.push({ path, auth: config.headers?.Authorization });
  await Promise.resolve();
  const [status, data] = routes(path, config);
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 400) throw new AxiosError(`Request failed with status ${status}`, 'ERR_BAD_REQUEST', config, null, response);
  return response;
}
api.defaults.adapter = fakeAdapter;
axios.defaults.adapter = fakeAdapter;

function makeStore(auth) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { user: { _id: 'me' }, loading: false, error: null, ...auth } },
  });
  injectStore(store);
  return store;
}

const originalLocation = window.location;
beforeEach(() => {
  calls = [];
  // Record navigation instead of letting jsdom try to load a page.
  delete window.location;
  window.location = { ...originalLocation, href: 'http://localhost/', pathname: '/' };
});
afterEach(() => { window.location = originalLocation; });

describe('API client token refresh', { timeout: 3000 }, () => {
  it('clears the session right away and does not reload when refresh fails', async () => {
    const store = makeStore({ token: 'expired', refreshToken: 'revoked' });
    routes = (path) => (path === '/auth/logout' ? [200, {}] : [401, { error: 'Invalid' }]);

    await expect(api.get('/users/me')).rejects.toThrow();

    // The stale token must be gone before anything else happens, or it is
    // persisted and the next page load starts the same failing cycle again.
    expect(store.getState().auth.token).toBeNull();
    expect(store.getState().auth.refreshToken).toBeNull();
    expect(store.getState().auth.user).toBeNull();
    expect(window.location.href).toBe('http://localhost/');
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1);
  });

  it('refreshes once for many parallel 401s and retries them all', async () => {
    const store = makeStore({ token: 'expired', refreshToken: 'r1' });
    let refreshes = 0;
    routes = (path, config) => {
      if (path === '/auth/refresh') {
        refreshes += 1;
        // Rotation: only the first use of r1 is valid.
        return refreshes === 1 && JSON.parse(config.data).refreshToken === 'r1'
          ? [200, { accessToken: 'fresh', refreshToken: 'r2' }]
          : [401, { error: 'Invalid refresh token' }];
      }
      return config.headers.Authorization === 'Bearer fresh' ? [200, { ok: path }] : [401, {}];
    };

    const results = await Promise.all(['/a', '/b', '/c'].map((p) => api.get(p)));
    expect(results.map((r) => r.data.ok)).toEqual(['/a', '/b', '/c']);
    expect(refreshes).toBe(1);
    expect(store.getState().auth.token).toBe('fresh');
    expect(store.getState().auth.refreshToken).toBe('r2');
  });

  it('never tries to refresh because of a 401 from the auth routes themselves', async () => {
    makeStore({ token: null, refreshToken: null });
    routes = () => [401, { error: 'Invalid credentials' }];
    await expect(api.post('/auth/login', { login: 'x', password: 'y' })).rejects.toThrow();
    expect(calls.map((c) => c.path)).toEqual(['/auth/login']);
  });
});
