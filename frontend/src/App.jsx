import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import Layout from './components/Layout/Layout.jsx';
import AuthPage from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Profile from './pages/Profile.jsx';
import Reels from './pages/Reels.jsx';
import Messaging from './pages/Messaging.jsx';
import MapPage from './pages/Map.jsx';
import Match from './pages/Match.jsx';
import Search from './pages/Search.jsx';
import Settings from './pages/Settings.jsx';
import Events from './pages/Events.jsx';
import Hashtag from './pages/Hashtag.jsx';
import { fetchCurrentUser } from './store/slices/authSlice.js';
import { connectSocket, disconnectSocket } from './services/socket.js';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useSelector((s) => s.auth);
  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full" /></div>;
  return user ? children : <Navigate to="/auth" replace />;
};

export default function App() {
  const dispatch = useDispatch();
  const { user, token } = useSelector((s) => s.auth);

  useEffect(() => {
    if (token) {
      dispatch(fetchCurrentUser());
    }
  }, [token, dispatch]);

  useEffect(() => {
    if (user && token) {
      connectSocket(token);
      return () => disconnectSocket();
    }
  }, [user, token]);

  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route index element={<Home />} />
        <Route path="reels" element={<Reels />} />
        <Route path="messages" element={<Messaging />} />
        <Route path="messages/:conversationId" element={<Messaging />} />
        <Route path="map" element={<MapPage />} />
        <Route path="match" element={<Match />} />
        <Route path="search" element={<Search />} />
        <Route path="settings" element={<Settings />} />
        <Route path="events" element={<Events />} />
        <Route path="hashtag/:tag" element={<Hashtag />} />
        <Route path=":username" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
