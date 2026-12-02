import React from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Home, Film, MessageCircle, Map, Heart, Search, Calendar } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', icon: Home, exact: true },
  { to: '/reels', icon: Film },
  { to: '/messages', icon: MessageCircle },
  { to: '/events', icon: Calendar },
  { to: '/map', icon: Map },
  { to: '/match', icon: Heart },
  { to: '/search', icon: Search },
];

export default function MobileNav() {
  const { unreadCount } = useSelector((s) => s.notifications);

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 z-20 safe-area-pb">
      <div className="flex items-center justify-around px-2 py-2">
        {NAV_ITEMS.map(({ to, icon: Icon, exact }) => (
          <NavLink
            key={to}
            to={to}
            end={exact}
            className={({ isActive }) =>
              `relative flex flex-col items-center p-2 rounded-xl transition-all ${
                isActive ? 'text-primary-500' : 'text-gray-400'
              }`
            }
          >
            {({ isActive }) => (
              <div className="relative">
                <Icon className={`w-6 h-6 ${isActive ? 'fill-primary-500' : ''}`} />
                {to === '/messages' && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[9px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </div>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
