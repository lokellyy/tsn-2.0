import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { Navigation, Calendar, Users, Loader2, MapPin, EyeOff, X } from 'lucide-react';
import api from '../services/api.js';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import FriendsGoing from '../components/Events/FriendsGoing.jsx';
import InviteFriendsModal from '../components/Events/InviteFriendsModal.jsx';
import { applyRsvp, canInvite } from '../components/Events/rsvp.js';


const createUserIcon = (avatarUrl, color = '#6366f1') =>
  L.divIcon({
    html: `<div style="width:40px;height:40px;border-radius:50%;border:3px solid ${color};overflow:hidden;background:#e5e7eb">
      ${avatarUrl ? `<img src="${avatarUrl}" style="width:100%;height:100%;object-fit:cover"/>` : '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:16px">👤</div>'}
    </div>`,
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

const createEventIcon = (count) =>
  L.divIcon({
    html: `<div style="background:#ef4444;color:white;padding:4px 8px;border-radius:12px;font-size:12px;font-weight:bold;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.3)">🎉 ${count} going</div>`,
    className: '',
    iconSize: [null, null],
    iconAnchor: [40, 20],
  });

const GEOLOCATION_WAIT_MS = 8000;

const VISIBILITY_OPTIONS = [
  ['off', 'Off'],
  ['friends', 'Friends'],
  ['everyone', 'Everyone'],
];

// Shows and changes who can see my location. The server enforces the rules;
// this only reflects them.
function LocationSharingBar({ status, onChange, saving }) {
  if (!status) return null;
  const live = status.sharing && status.expiresAt;
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl p-3 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        {status.visibility === 'off' ? (
          <EyeOff className="w-4 h-4 text-gray-400 flex-shrink-0" />
        ) : (
          <MapPin className="w-4 h-4 text-primary-500 flex-shrink-0" />
        )}
        <p className="text-sm text-gray-600 dark:text-gray-300 truncate" data-testid="sharing-status">
          {status.visibility === 'off'
            ? 'Your location is hidden'
            : live
              ? `Sharing ${status.precision === 'approximate' ? 'an approximate spot' : 'your exact spot'} with ${status.visibility === 'friends' ? 'friends' : 'everyone'} until ${format(new Date(status.expiresAt), 'h:mm a')}`
              : 'Sharing is on, but we could not get your location'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex bg-gray-100 dark:bg-gray-700 rounded-xl p-0.5" role="group" aria-label="Who can see my location">
          {VISIBILITY_OPTIONS.map(([value, label]) => (
            <button
              key={value}
              disabled={saving}
              onClick={() => onChange({ visibility: value })}
              aria-pressed={status.visibility === value}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${status.visibility === value ? 'bg-primary-500 text-white shadow' : 'text-gray-500'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {status.visibility !== 'off' && (
          <button
            disabled={saving}
            onClick={() => onChange({ precision: status.precision === 'exact' ? 'approximate' : 'exact' })}
            className="px-3 py-1 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-600 text-gray-500"
            title="Approximate rounds your spot to about 500 m"
          >
            {status.precision === 'exact' ? 'Exact' : '~500 m'}
          </button>
        )}
      </div>
    </div>
  );
}

// The tapped event, with "I'm going", "Invite friends" and which friends are going.
function SelectedEventCard({ event, user, onRSVP, onClose }) {
  const [inviting, setInviting] = useState(false);
  const going = event.myStatus === 'going';
  return (
    <div className="card p-4" data-testid="selected-event">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-bold truncate">{event.title}</p>
          <p className="text-xs text-gray-500 truncate">
            {format(new Date(event.startDate), 'h:mm a')} · {event.location?.venue || event.location?.address}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">{event.goingCount ?? 0} going</p>
        </div>
        <button onClick={onClose} aria-label="Close event"><X className="w-4 h-4 text-gray-400" /></button>
      </div>
      <FriendsGoing friends={event.friendsGoing} className="mt-2" />
      <div className="flex gap-2 mt-3">
        <button
          onClick={() => onRSVP(event, going ? 'not_going' : 'going')}
          className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all ${going ? 'bg-primary-500 text-white' : 'bg-primary-50 text-primary-600 hover:bg-primary-100 dark:bg-primary-900/20'}`}
        >
          {going ? "✓ I'm going" : "I'm going"}
        </button>
        {canInvite(event, user) && (
          <button
            onClick={() => setInviting(true)}
            className="flex-1 py-2 rounded-xl text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 hover:bg-gray-200"
          >
            Invite friends
          </button>
        )}
      </div>
      {inviting && <InviteFriendsModal event={event} onClose={() => setInviting(false)} />}
    </div>
  );
}

export default function MapPage() {
  const { user } = useSelector((s) => s.auth);
  const [friendLocations, setFriendLocations] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [center, setCenter] = useState([40.7128, -74.0060]); // Default NYC
  const [myCoords, setMyCoords] = useState(null); // { lat, lng } once the browser gives it
  const [sharing, setSharing] = useState(null);
  const [savingSharing, setSavingSharing] = useState(false);
  const [selectedTab, setSelectedTab] = useState('friends');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const loadNearby = (lat, lng) =>
    api.get(`/users/nearby?lat=${lat}&lng=${lng}`).then((res) => {
      setFriendLocations(res.data.users || []);
    }).catch(() => {});

  // Send my position to the server. It only stores it if my setting allows sharing.
  const shareMyLocation = (coords) =>
    api.put('/users/me/location', coords).then((res) => setSharing(res.data.location)).catch(() => {});

  useEffect(() => {
    const statusRequest = api.get('/users/me/location')
      .then((res) => { setSharing(res.data.location); return res.data.location; })
      .catch(() => null);

    const loadTonight = (query = '') =>
      api.get(`/events/tonight${query}`).then((res) => {
        setEvents(res.data.events || []);
      }).catch(() => {}).finally(() => setLoading(false));

    // If the browser never answers (no geolocation, or the prompt is ignored),
    // show the map with events anyway instead of spinning forever.
    let located = false;
    const fallbackTimer = setTimeout(() => { if (!located) loadTonight(); }, GEOLOCATION_WAIT_MS);
    const useFallback = () => { clearTimeout(fallbackTimer); if (!located) loadTonight(); };

    if (!navigator.geolocation) {
      useFallback();
    } else {
      navigator.geolocation.getCurrentPosition((pos) => {
        located = true;
        clearTimeout(fallbackTimer);
        const { latitude, longitude } = pos.coords;
        setCenter([latitude, longitude]);
        setMyCoords({ lat: latitude, lng: longitude });

        statusRequest.then((status) => {
          if (status && status.visibility !== 'off') shareMyLocation({ lat: latitude, lng: longitude });
        });
        loadNearby(latitude, longitude);
        loadTonight(`?lat=${latitude}&lng=${longitude}`);
      }, useFallback, { timeout: GEOLOCATION_WAIT_MS, maximumAge: 5 * 60 * 1000 });
    }
    return () => clearTimeout(fallbackTimer);
  }, []);

  const rsvp = async (event, status) => {
    try {
      await api.post(`/events/${event._id}/attend`, { status });
      const change = (e) => (e._id === event._id ? applyRsvp(e, status === 'not_going' ? null : status, user) : e);
      setEvents((prev) => prev.map(change));
      setSelectedEvent((prev) => (prev ? change(prev) : prev));
      if (status === 'going') toast.success("You're going! 🎉");
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not RSVP');
    }
  };

  const changeSharing = async (change) => {
    setSavingSharing(true);
    try {
      const res = await api.put('/users/settings/location', change);
      let status = res.data.location;
      if (status.visibility !== 'off' && myCoords) {
        status = (await api.put('/users/me/location', myCoords)).data.location;
      }
      setSharing(status);
    } catch {
      // keep the old status on failure
    } finally {
      setSavingSharing(false);
    }
  };

  if (loading) return <div className="flex justify-center items-center h-96"><Loader2 className="w-8 h-8 animate-spin text-primary-500" /></div>;

  return (
    <div className="h-[calc(100vh-5rem)] flex flex-col gap-4">
      {/* Tabs */}
      <div className="flex bg-white dark:bg-gray-800 rounded-2xl p-1 shadow-sm border border-gray-100 dark:border-gray-700">
        {[['friends', 'Friends', Users], ['events', "Tonight's Events", Calendar]].map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setSelectedTab(key)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all ${selectedTab === key ? 'bg-primary-500 text-white shadow' : 'text-gray-500'}`}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      <LocationSharingBar status={sharing} onChange={changeSharing} saving={savingSharing} />

      {/* Map */}
      <div className="flex-1 rounded-2xl overflow-hidden shadow-sm border border-gray-200 dark:border-gray-700">
        <MapContainer center={center} zoom={13} className="h-full w-full">
          <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

          {/* User's location */}
          <Marker position={center} icon={createUserIcon(user?.avatar, '#6366f1')}>
            <Popup>
              <div className="text-center">
                <strong>You</strong>
                <p className="text-xs text-gray-500">Your location</p>
              </div>
            </Popup>
          </Marker>

          {/* Friends */}
          {selectedTab === 'friends' && friendLocations.map((friend) => {
            const [lng, lat] = friend.location?.coordinates || [0, 0];
            if (!lat || !lng) return null;
            return (
              <React.Fragment key={friend._id}>
                <Marker position={[lat, lng]} icon={createUserIcon(friend.avatar, friend.isFriend ? '#22c55e' : '#6366f1')}>
                  <Popup>
                    <div className="flex items-center gap-2 p-1">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200">
                        {friend.avatar && <img src={friend.avatar} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div>
                        <Link to={`/${friend.username}`} className="font-semibold text-primary-600 hover:underline">{friend.displayName}</Link>
                        <p className="text-xs text-gray-500">
                          {friend.location?.city}
                          {friend.location?.approximate && ' · approximate area'}
                        </p>
                      </div>
                    </div>
                  </Popup>
                </Marker>
                {friend.location?.approximate && (
                  <Circle center={[lat, lng]} radius={250} pathOptions={{ color: '#6366f1', fillColor: '#6366f1', fillOpacity: 0.08, weight: 1 }} />
                )}
              </React.Fragment>
            );
          })}

          {/* Events */}
          {selectedTab === 'events' && events.map((event) => {
            const [lng, lat] = event.location?.coordinates || [0, 0];
            if (!lat || !lng) return null;
            const goingCount = event.goingCount ?? 0;
            return (
              <React.Fragment key={event._id}>
                <Marker position={[lat, lng]} icon={createEventIcon(goingCount)} eventHandlers={{ click: () => setSelectedEvent(event) }}>
                  <Popup>
                    <div className="min-w-48">
                      <p className="font-semibold">{event.title}</p>
                      <p className="text-xs text-gray-500">{event.location.address}</p>
                      <p className="text-xs font-medium text-primary-600 mt-1">{format(new Date(event.startDate), 'h:mm a')}</p>
                      <p className="text-xs text-gray-500">{goingCount} going</p>
                    </div>
                  </Popup>
                </Marker>
                <Circle center={[lat, lng]} radius={200} pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.1 }} />
              </React.Fragment>
            );
          })}
        </MapContainer>
      </div>

      {selectedTab === 'events' && selectedEvent && (
        <SelectedEventCard event={selectedEvent} user={user} onRSVP={rsvp} onClose={() => setSelectedEvent(null)} />
      )}

      {/* Event list */}
      {selectedTab === 'events' && events.length > 0 && (
        <div className="max-h-48 overflow-y-auto space-y-2">
          {events.map((event) => {
            const goingCount = event.goingCount ?? 0;
            return (
              <div key={event._id} className="card p-3 flex items-center gap-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors" onClick={() => setSelectedEvent(event)}>
                {event.coverImage ? (
                  <img src={event.coverImage} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" alt="" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center flex-shrink-0"><Calendar className="w-6 h-6 text-red-500" /></div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{event.title}</p>
                  <p className="text-xs text-gray-500">{format(new Date(event.startDate), 'h:mm a')} · {event.location?.venue || event.location?.address}</p>
                  {event.friendsGoing?.length > 0 && (
                    <p className="text-xs font-medium text-green-600">{event.friendsGoing.length} friend{event.friendsGoing.length > 1 ? 's' : ''} going</p>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-bold text-primary-600">{goingCount}</p>
                  <p className="text-xs text-gray-500">going</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedTab === 'friends' && friendLocations.length === 0 && (
        <div className="card p-6 text-center text-gray-500">
          <Navigation className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="font-medium">No friends nearby</p>
          <p className="text-sm">People who share their location with you will appear here</p>
        </div>
      )}
    </div>
  );
}
