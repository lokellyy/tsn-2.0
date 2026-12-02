import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { Navigation, Calendar, Users, Loader2, MapPin } from 'lucide-react';
import api from '../services/api.js';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

// Fix default leaflet icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png', iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png', shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png' });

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

export default function MapPage() {
  const { user } = useSelector((s) => s.auth);
  const [friendLocations, setFriendLocations] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [center, setCenter] = useState([40.7128, -74.0060]); // Default NYC
  const [selectedTab, setSelectedTab] = useState('friends');
  const [selectedEvent, setSelectedEvent] = useState(null);

  useEffect(() => {
    // Get user's current location
    navigator.geolocation?.getCurrentPosition((pos) => {
      const { latitude, longitude } = pos.coords;
      setCenter([latitude, longitude]);
      // Update on server
      api.get(`/users/nearby?lat=${latitude}&lng=${longitude}`).then((res) => {
        setFriendLocations(res.data.users || []);
      }).catch(() => {});

      api.get(`/events/tonight?lat=${latitude}&lng=${longitude}`).then((res) => {
        setEvents(res.data.events || []);
        setLoading(false);
      }).catch(() => setLoading(false));
    }, () => {
      // Fallback: load events without location
      api.get('/events/tonight').then((res) => {
        setEvents(res.data.events || []);
        setLoading(false);
      }).catch(() => setLoading(false));
    });
  }, []);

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
              <Marker key={friend._id} position={[lat, lng]} icon={createUserIcon(friend.avatar)}>
                <Popup>
                  <div className="flex items-center gap-2 p-1">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200">
                      {friend.avatar && <img src={friend.avatar} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <div>
                      <Link to={`/${friend.username}`} className="font-semibold text-primary-600 hover:underline">{friend.displayName}</Link>
                      <p className="text-xs text-gray-500">{friend.location?.city}</p>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Events */}
          {selectedTab === 'events' && events.map((event) => {
            const [lng, lat] = event.location?.coordinates || [0, 0];
            if (!lat || !lng) return null;
            const goingCount = event.attendees?.filter((a) => a.status === 'going').length || 0;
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

      {/* Event list */}
      {selectedTab === 'events' && events.length > 0 && (
        <div className="max-h-48 overflow-y-auto space-y-2">
          {events.map((event) => {
            const goingCount = event.attendees?.filter((a) => a.status === 'going').length || 0;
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
          <p className="text-sm">Friends who share their location will appear here</p>
        </div>
      )}
    </div>
  );
}
