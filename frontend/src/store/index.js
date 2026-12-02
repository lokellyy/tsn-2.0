import { configureStore } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';
import feedReducer from './slices/feedSlice.js';
import messagingReducer from './slices/messagingSlice.js';
import notificationReducer from './slices/notificationSlice.js';

const authPersistConfig = { key: 'auth', storage, whitelist: ['token', 'refreshToken', 'user'] };

const rootReducer = combineReducers({
  auth: persistReducer(authPersistConfig, authReducer),
  feed: feedReducer,
  messaging: messagingReducer,
  notifications: notificationReducer,
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: { ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'] } }),
});

export const persistor = persistStore(store);
