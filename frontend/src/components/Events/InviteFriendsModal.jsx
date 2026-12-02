import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Loader2, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import api from '../../services/api.js';

// Pick friends to invite to an event. The server only accepts mutual friends.
export default function InviteFriendsModal({ event, onClose }) {
  const [friends, setFriends] = useState(null);
  const [selected, setSelected] = useState([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.get('/users/me/friends')
      .then((res) => setFriends(res.data.friends || []))
      .catch(() => setFriends([]));
  }, []);

  // Friends who already RSVP'd, by status ('going' or 'interested').
  const rsvpOf = new Map((event.attendees || []).map((a) => [a.user?._id || a.user, a.status]));
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const send = async () => {
    setSending(true);
    try {
      const res = await api.post(`/events/${event._id}/invite`, { userIds: selected });
      toast.success(res.data.invited === 1 ? 'Invite sent' : `${res.data.invited} invites sent`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not send invites');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[1000] flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Invite friends"
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="min-w-0">
            <p className="font-bold">Invite friends</p>
            <p className="text-xs text-gray-500 truncate">{event.title}</p>
          </div>
          <button onClick={onClose} aria-label="Close"><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {friends === null ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary-500" /></div>
          ) : friends.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-8">Add friends to invite them to events</p>
          ) : (
            friends.map((f) => {
              const there = rsvpOf.get(f._id);
              const on = selected.includes(f._id);
              return (
                <button
                  key={f._id}
                  disabled={there}
                  onClick={() => toggle(f._id)}
                  className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 text-left"
                >
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                    {f.avatar && <img src={f.avatar} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <span className="flex-1 text-sm font-medium truncate">{f.displayName}</span>
                  {there ? (
                    <span className="text-xs text-gray-400">{there === 'going' ? 'Going' : 'Interested'}</span>
                  ) : (
                    <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${on ? 'bg-primary-500 border-primary-500' : 'border-gray-300'}`}>
                      {on && <Check className="w-3 h-3 text-white" />}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
        <div className="p-4 border-t border-gray-100 dark:border-gray-700">
          <button onClick={send} disabled={!selected.length || sending} className="btn-primary w-full disabled:opacity-40">
            {sending ? 'Sending...' : selected.length ? `Invite ${selected.length}` : 'Invite'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
