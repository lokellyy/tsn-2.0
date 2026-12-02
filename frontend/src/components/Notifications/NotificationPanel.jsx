import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { fetchNotifications } from '../../store/slices/notificationSlice.js';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { X } from 'lucide-react';

const TYPE_ICON = { like: '❤️', comment: '💬', follow: '👤', friend_request: '🤝', match: '✨', message: '📩', reel_like: '❤️', event_invite: '📅' };

export default function NotificationPanel({ onClose }) {
  const dispatch = useDispatch();
  const { items } = useSelector((s) => s.notifications);

  useEffect(() => { dispatch(fetchNotifications()); }, [dispatch]);

  return (
    <div className="absolute top-14 right-4 w-80 max-h-96 overflow-y-auto bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 z-50 animate-slide-up">
      <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
        <h3 className="font-bold">Notifications</h3>
        <button onClick={onClose}><X className="w-4 h-4 text-gray-400" /></button>
      </div>
      {items.length === 0 ? (
        <div className="p-8 text-center text-gray-400 text-sm">No notifications yet</div>
      ) : (
        items.slice(0, 20).map((n) => (
          <div key={n._id} className={`flex items-start gap-3 p-3 border-b border-gray-50 dark:border-gray-700 last:border-0 ${!n.isRead ? 'bg-primary-50 dark:bg-primary-900/10' : ''}`}>
            <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
              {n.sender?.avatar ? <img src={n.sender.avatar} className="w-full h-full object-cover" alt="" /> : <span className="w-full h-full flex items-center justify-center text-sm">{TYPE_ICON[n.type] || '🔔'}</span>}
            </div>
            <div className="flex-1 min-w-0">
              {n.sender?.username && <Link to={`/${n.sender.username}`} className="font-semibold text-xs hover:underline">{n.sender.displayName}</Link>}
              <p className="text-xs text-gray-600 dark:text-gray-400">{n.text || n.type.replace(/_/g, ' ')}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
