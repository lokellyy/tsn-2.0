import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Bell, Zap, Users } from 'lucide-react';
import { markAllRead } from '../../store/slices/notificationSlice.js';
import NotificationPanel from '../Notifications/NotificationPanel.jsx';
import { AnimatePresence } from 'framer-motion';
import FriendRequests from '../Profile/FriendRequests.jsx';

export default function TopBar() {
  const { user } = useSelector((s) => s.auth);
  const { unreadCount } = useSelector((s) => s.notifications);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const dispatch = useDispatch();

  return (
    <header className="md:hidden sticky top-0 z-10 bg-white/80 dark:bg-gray-800/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-700 px-4 py-3 flex items-center justify-between">
      <Link to="/" className="flex items-center gap-1.5">
        <Zap className="w-6 h-6 text-primary-500" fill="#6366f1" />
        <span className="text-xl font-black text-primary-500">TSN 2.0</span>
      </Link>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setShowFriends(true)}
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <Users className="w-5 h-5" />
        </button>
        <button
          onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs) dispatch(markAllRead()); }}
          className="relative p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[9px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {user && (
          <Link to={`/${user.username}`} className="w-8 h-8 rounded-full overflow-hidden bg-gray-200">
            {user.avatar ? (
              <img src={user.avatar} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-gray-500 text-xs">
                {user.displayName?.[0]?.toUpperCase()}
              </div>
            )}
          </Link>
        )}
      </div>

      {showNotifs && <NotificationPanel onClose={() => setShowNotifs(false)} />}
      <AnimatePresence>
        {showFriends && <FriendRequests onClose={() => setShowFriends(false)} />}
      </AnimatePresence>
    </header>
  );
}
