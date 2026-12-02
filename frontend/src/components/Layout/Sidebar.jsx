import React, { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Home, Film, MessageCircle, Map, Heart, Search, Settings, Zap, Users, Calendar } from 'lucide-react';
import { logout } from '../../store/slices/authSlice.js';
import { AnimatePresence } from 'framer-motion';
import FriendRequests from '../Profile/FriendRequests.jsx';

const NAV_ITEMS = [
  { to: '/', icon: Home, label: 'Home', exact: true },
  { to: '/reels', icon: Film, label: 'Reels' },
  { to: '/messages', icon: MessageCircle, label: 'Messages' },
  { to: '/map', icon: Map, label: 'Map' },
  { to: '/events', icon: Calendar, label: 'Events' },
  { to: '/match', icon: Heart, label: 'Match' },
  { to: '/search', icon: Search, label: 'Explore' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Sidebar() {
  const { user } = useSelector((s) => s.auth);
  const { unreadCount } = useSelector((s) => s.notifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [showFriendRequests, setShowFriendRequests] = useState(false);

  const handleLogout = async () => {
    await dispatch(logout());
    navigate('/auth');
  };

  return (
    <aside className="hidden md:flex flex-col fixed left-0 top-0 h-full w-64 bg-white dark:bg-gray-800 border-r border-gray-100 dark:border-gray-700 z-20 py-6 px-4">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2 px-2 mb-8">
        <Zap className="w-7 h-7 text-primary-500" fill="#6366f1" />
        <span className="text-2xl font-black text-primary-500">TSN 2.0</span>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map(({ to, icon: Icon, label, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`
            }
          >
            <div className="relative">
              <Icon className="w-5 h-5" />
              {label === 'Messages' && unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User profile at bottom */}
      {user && (
        <div className="pt-4 border-t border-gray-100 dark:border-gray-700 space-y-1">
          {/* Friends button */}
          <button
            onClick={() => setShowFriendRequests(true)}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all"
          >
            <Users className="w-5 h-5" />
            Friends
          </button>

          <Link to={`/${user.username}`} className="flex items-center gap-3 px-2 py-2 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
            <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
              {user.avatar ? (
                <img src={user.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-sm">
                  {user.displayName?.[0]?.toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{user.displayName}</p>
              <p className="text-xs text-gray-500 truncate">@{user.username}</p>
            </div>
          </Link>
        </div>
      )}

      <AnimatePresence>
        {showFriendRequests && <FriendRequests onClose={() => setShowFriendRequests(false)} />}
      </AnimatePresence>
    </aside>
  );
}
