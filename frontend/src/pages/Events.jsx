import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar, MapPin, Users, Plus, Search, Filter, X, Loader2,
  Clock, ChevronRight, Star, Globe, Lock, UserCheck, Ticket,
  Flame, Music, Utensils, Briefcase, Dumbbell, Palette, BookOpen, PartyPopper,
} from 'lucide-react';
import { format, isToday, isTomorrow, isPast } from 'date-fns';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../services/api.js';
import { toast } from 'react-toastify';
import FriendsGoing from '../components/Events/FriendsGoing.jsx';
import InviteFriendsModal from '../components/Events/InviteFriendsModal.jsx';
import LocationPicker from '../components/Events/LocationPicker.jsx';
import { applyRsvp, canInvite } from '../components/Events/rsvp.js';

const CATEGORIES = [
  { key: 'all', label: 'All', icon: Flame },
  { key: 'party', label: 'Party', icon: PartyPopper },
  { key: 'music', label: 'Music', icon: Music },
  { key: 'food', label: 'Food', icon: Utensils },
  { key: 'networking', label: 'Network', icon: Briefcase },
  { key: 'sports', label: 'Sports', icon: Dumbbell },
  { key: 'art', label: 'Art', icon: Palette },
  { key: 'education', label: 'Learn', icon: BookOpen },
];

const CATEGORY_COLORS = {
  party: 'bg-pink-100 text-pink-600',
  music: 'bg-purple-100 text-purple-600',
  food: 'bg-orange-100 text-orange-600',
  networking: 'bg-blue-100 text-blue-600',
  sports: 'bg-green-100 text-green-600',
  art: 'bg-yellow-100 text-yellow-600',
  education: 'bg-indigo-100 text-indigo-600',
  other: 'bg-gray-100 text-gray-600',
};

function formatEventDate(date) {
  const d = new Date(date);
  if (isToday(d)) return `Today · ${format(d, 'h:mm a')}`;
  if (isTomorrow(d)) return `Tomorrow · ${format(d, 'h:mm a')}`;
  return format(d, 'EEE, MMM d · h:mm a');
}

function EventCard({ event, onRSVP }) {
  const { user } = useSelector((s) => s.auth);
  const [inviting, setInviting] = useState(false);
  // Counts come from the server; attendee names are limited to my friends, the host and me.
  const goingCount = event.goingCount ?? 0;
  const interestedCount = event.interestedCount ?? 0;
  const myStatus = event.myStatus;
  const isFull = event.maxAttendees && goingCount >= event.maxAttendees;
  const past = isPast(new Date(event.startDate));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="card overflow-hidden hover:shadow-md transition-shadow"
    >
      {/* Cover */}
      <div className="relative h-40 bg-gradient-to-br from-primary-400 to-purple-500 overflow-hidden">
        {event.coverImage ? (
          <img src={event.coverImage} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-5xl opacity-40">
            {event.category === 'party' ? '🎉' : event.category === 'music' ? '🎵' :
             event.category === 'food' ? '🍽️' : event.category === 'sports' ? '⚽' :
             event.category === 'art' ? '🎨' : '📅'}
          </div>
        )}

        {/* Date badge */}
        <div className="absolute top-3 left-3 bg-white rounded-xl overflow-hidden shadow-md text-center w-12">
          <div className="bg-primary-500 text-white text-[10px] font-bold py-0.5 uppercase">
            {format(new Date(event.startDate), 'MMM')}
          </div>
          <div className="text-gray-900 font-black text-lg leading-tight">
            {format(new Date(event.startDate), 'd')}
          </div>
        </div>

        {/* Category badge */}
        <div className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${CATEGORY_COLORS[event.category] || CATEGORY_COLORS.other}`}>
          {event.category}
        </div>

        {past && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="text-white font-bold text-sm bg-black/50 px-3 py-1 rounded-full">Event Ended</span>
          </div>
        )}
      </div>

      <div className="p-4">
        <h3 className="font-bold text-base mb-1 line-clamp-1">{event.title}</h3>

        <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
          <Clock className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{formatEventDate(event.startDate)}</span>
        </div>

        {event.location?.venue || event.location?.address ? (
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-3">
            <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="truncate">{event.location.venue || event.location.address}</span>
          </div>
        ) : null}

        <FriendsGoing friends={event.friendsGoing} className="mb-2" />

        {/* Counts */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {goingCount > 0 && (
              <span className="text-xs text-gray-500 ml-1">
                {goingCount} going{interestedCount > 0 ? ` · ${interestedCount} interested` : ''}
              </span>
            )}
          </div>

          {event.maxAttendees && (
            <span className={`text-xs font-medium ${isFull ? 'text-red-500' : 'text-gray-400'}`}>
              {isFull ? 'Full' : `${event.maxAttendees - goingCount} spots left`}
            </span>
          )}
        </div>

        {/* RSVP buttons */}
        {!past && (
          <div className="flex gap-2">
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onRSVP(event._id, myStatus === 'going' ? null : 'going')}
              disabled={isFull && myStatus !== 'going'}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${
                myStatus === 'going'
                  ? 'bg-primary-500 text-white'
                  : 'bg-primary-50 text-primary-600 hover:bg-primary-100 dark:bg-primary-900/20'
              } disabled:opacity-40`}
            >
              {myStatus === 'going' ? '✓ Going' : 'Going'}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onRSVP(event._id, myStatus === 'interested' ? null : 'interested')}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${
                myStatus === 'interested'
                  ? 'bg-yellow-400 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {myStatus === 'interested' ? '⭐ Interested' : 'Interested'}
            </motion.button>
            {canInvite(event, user) && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setInviting(true)}
                className="px-3 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 hover:bg-gray-200"
                aria-label="Invite friends"
              >
                <Users className="w-4 h-4" />
              </motion.button>
            )}
          </div>
        )}
      </div>
      {inviting && <InviteFriendsModal event={event} onClose={() => setInviting(false)} />}
    </motion.div>
  );
}

function CreateEventModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'other',
    startDate: '',
    endDate: '',
    venue: '',
    address: '',
    city: '',
    maxAttendees: '',
    visibility: 'public',
  });
  const [loading, setLoading] = useState(false);
  const [coordinates, setCoordinates] = useState(null); // [lng, lat] from the map picker
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.startDate) return toast.error('Title and start date are required');
    if (!coordinates) return toast.error('Tap the map to place your event');
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('startDate', new Date(form.startDate).toISOString());
      if (form.endDate) fd.append('endDate', new Date(form.endDate).toISOString());
      fd.append('location', JSON.stringify({ venue: form.venue, address: form.address, city: form.city, coordinates }));
      fd.append('visibility', form.visibility);
      if (form.maxAttendees) fd.append('maxAttendees', form.maxAttendees);
      if (coverFile) fd.append('coverImage', coverFile);

      const res = await api.post('/events', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Event created!');
      onCreated(res.data.event);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        className="bg-white dark:bg-gray-800 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="sticky top-0 bg-white dark:bg-gray-800 z-10 flex items-center justify-between p-5 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-xl font-bold">Create Event</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Cover image */}
          <label className="block cursor-pointer">
            <div className={`relative h-36 rounded-2xl overflow-hidden bg-gradient-to-br from-primary-300 to-purple-400 flex items-center justify-center ${coverPreview ? '' : 'border-2 border-dashed border-gray-300'}`}>
              {coverPreview ? (
                <img src={coverPreview} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="text-center text-white/80">
                  <Plus className="w-8 h-8 mx-auto mb-1" />
                  <p className="text-sm font-medium">Add cover image</p>
                </div>
              )}
            </div>
            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </label>

          <input
            className="input"
            placeholder="Event title *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <textarea
            className="input resize-none"
            placeholder="Describe your event..."
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          {/* Category */}
          <div>
            <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">Category</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.filter((c) => c.key !== 'all').map(({ key, label }) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setForm({ ...form, category: key })}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${form.category === key ? 'bg-primary-500 text-white border-primary-500' : 'border-gray-300 text-gray-500'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Start *</label>
              <input
                type="datetime-local"
                className="input text-sm"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">End</label>
              <input
                type="datetime-local"
                className="input text-sm"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <LocationPicker value={coordinates} onChange={setCoordinates} />
            <input className="input" placeholder="Venue name" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} />
            <input className="input" placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <input className="input" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </div>

          {/* Max attendees + Visibility */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Max Attendees</label>
              <input
                type="number"
                className="input text-sm"
                placeholder="Unlimited"
                value={form.maxAttendees}
                onChange={(e) => setForm({ ...form, maxAttendees: e.target.value })}
                min="1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1">Visibility</label>
              <select
                className="input text-sm"
                value={form.visibility}
                onChange={(e) => setForm({ ...form, visibility: e.target.value })}
              >
                <option value="public">Public</option>
                <option value="friends">Friends</option>
                <option value="invite_only">Invite Only</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {loading ? 'Creating...' : 'Create Event'}
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
}

export default function Events() {
  const { user } = useSelector((s) => s.auth);
  const [events, setEvents] = useState([]);
  const [myEvents, setMyEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [tab, setTab] = useState('discover');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [tonightEvents, setTonightEvents] = useState(null);
  const [invites, setInvites] = useState([]);

  const loadEvents = useCallback(async (reset = false) => {
    setLoading(true);
    try {
      const currentPage = reset ? 1 : page;
      const params = new URLSearchParams({ page: currentPage, limit: 12 });
      if (category !== 'all') params.append('category', category);
      const res = await api.get(`/events?${params}`);
      const newEvents = res.data.events || [];
      setEvents((prev) => reset ? newEvents : [...prev, ...newEvents]);
      setHasMore(newEvents.length === 12);
    } catch {}
    setLoading(false);
  }, [category, page]);

  const loadMyEvents = async () => {
    try {
      const res = await api.get('/events?visibility=friends&limit=50');
      setMyEvents(res.data.events?.filter((e) => e.creator?._id === user?._id || e.myStatus === 'going') || []);
    } catch {}
  };

  useEffect(() => {
    setPage(1);
    loadEvents(true);
  }, [category]);

  useEffect(() => {
    if (tab === 'mine') loadMyEvents();
    if (tab === 'tonight' && tonightEvents === null) {
      api.get('/events/tonight')
        .then((res) => setTonightEvents(res.data.events || []))
        .catch(() => setTonightEvents([]));
    }
  }, [tab]);

  const loadInvites = () =>
    api.get('/events/invites/me').then((res) => setInvites(res.data.invites || [])).catch(() => {});

  useEffect(() => { loadInvites(); }, []);

  const respondToInvite = async (invite, status) => {
    try {
      await api.post(`/events/invites/${invite._id}/respond`, { status });
      setInvites((prev) => prev.filter((i) => i._id !== invite._id));
      if (status === 'going') {
        updateEverywhere(invite.event._id, (e) => applyRsvp(e, 'going', user));
        toast.success("You're going! 🎉");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not answer invite');
    }
  };

  // Apply a change to an event in every list on this page.
  const updateEverywhere = (eventId, change) => {
    const update = (list) => list?.map((e) => (e._id === eventId ? change(e) : e));
    setEvents(update);
    setMyEvents(update);
    setTonightEvents(update);
  };

  const handleRSVP = async (eventId, status) => {
    try {
      if (!status) {
        // Remove RSVP - toggle off going
        await api.post(`/events/${eventId}/attend`, { status: 'not_going' });
      } else {
        await api.post(`/events/${eventId}/attend`, { status });
      }

      updateEverywhere(eventId, (e) => applyRsvp(e, status, user));
      toast.success(status === 'going' ? "You're going! 🎉" : status === 'interested' ? 'Marked as interested!' : 'RSVP removed');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to RSVP');
    }
  };

  const filtered = events.filter((e) =>
    !searchQuery || e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.location?.city?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-2xl mx-auto pb-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-black">Events</h1>
          <p className="text-sm text-gray-500">Discover what's happening nearby</p>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowCreate(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Create
        </motion.button>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          className="input pl-10"
          placeholder="Search events..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Invites from friends */}
      {invites.length > 0 && (
        <div className="card p-3 mb-4 space-y-2" data-testid="invites">
          <p className="text-sm font-semibold">Invites</p>
          {invites.map((invite) => (
            <div key={invite._id} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-gray-200 flex-shrink-0">
                {invite.from?.avatar && <img src={invite.from.avatar} alt="" className="w-full h-full object-cover" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate"><span className="font-semibold">{invite.from?.displayName}</span> invited you to {invite.event.title}</p>
                <p className="text-xs text-gray-500">{formatEventDate(invite.event.startDate)}</p>
              </div>
              <button onClick={() => respondToInvite(invite, 'going')} className="btn-primary text-xs px-3 py-1.5">I'm going</button>
              <button onClick={() => respondToInvite(invite, 'declined')} className="text-xs text-gray-400 hover:text-gray-600 px-2" aria-label="Decline invite">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex bg-white dark:bg-gray-800 rounded-2xl p-1 mb-4 border border-gray-100 dark:border-gray-700">
        {[['discover', 'Discover'], ['mine', 'My Events'], ['tonight', "Tonight"]].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${tab === key ? 'bg-primary-500 text-white shadow' : 'text-gray-500'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Category filter (discover tab) */}
      {tab === 'discover' && (
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4 hide-scrollbar">
          {CATEGORIES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full whitespace-nowrap text-sm font-medium flex-shrink-0 transition-all border ${
                category === key
                  ? 'bg-primary-500 text-white border-primary-500'
                  : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>
      )}

      {/* Tonight */}
      {tab === 'tonight' && <TonightTab events={tonightEvents} onRSVP={handleRSVP} />}

      {/* My Events */}
      {tab === 'mine' && (
        <div className="space-y-4">
          {myEvents.length === 0 ? (
            <div className="card p-10 text-center text-gray-400">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-semibold">No events yet</p>
              <p className="text-sm">Create an event or RSVP to events</p>
              <button onClick={() => setShowCreate(true)} className="btn-primary mt-4">
                Create Event
              </button>
            </div>
          ) : (
            myEvents.map((event) => (
              <EventCard key={event._id} event={event} onRSVP={handleRSVP} />
            ))
          )}
        </div>
      )}

      {/* Discover */}
      {tab === 'discover' && (
        <>
          {loading && events.length === 0 ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="card p-10 text-center text-gray-400">
              <Calendar className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p className="font-semibold">No events found</p>
              <p className="text-sm">Be the first to create one!</p>
              <button onClick={() => setShowCreate(true)} className="btn-primary mt-4">
                Create Event
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filtered.map((event) => (
                <EventCard key={event._id} event={event} onRSVP={handleRSVP} />
              ))}
            </div>
          )}

          {hasMore && !loading && filtered.length > 0 && (
            <button
              onClick={() => { setPage((p) => p + 1); loadEvents(); }}
              className="w-full mt-4 py-3 rounded-2xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              Load more events
            </button>
          )}
        </>
      )}

      {/* Create modal */}
      <AnimatePresence>
        {showCreate && (
          <CreateEventModal
            onClose={() => setShowCreate(false)}
            onCreated={(event) => setEvents((prev) => [event, ...prev])}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function TonightTab({ events, onRSVP }) {
  if (events === null) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>;

  if (events.length === 0) {
    return (
      <div className="card p-10 text-center text-gray-400">
        <PartyPopper className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="font-semibold">Nothing happening tonight</p>
        <p className="text-sm">Check back later or explore all events</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-gray-500">{events.length} events happening tonight</p>
      {events.map((event) => (
        <EventCard key={event._id} event={event} onRSVP={onRSVP} />
      ))}
    </div>
  );
}
