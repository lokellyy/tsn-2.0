import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';

function ClickToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lng, e.latlng.lat]) });
  return null;
}

// Tap the map to set where an event is. value is [lng, lat] or null.
// Starts at the host's current position when the browser shares it.
export default function LocationPicker({ value, onChange }) {
  const [center, setCenter] = useState(value ? [value[1], value[0]] : [40.7128, -74.006]);
  const [ready, setReady] = useState(Boolean(value));

  useEffect(() => {
    if (value) return undefined;
    const timer = setTimeout(() => setReady(true), 3000);
    navigator.geolocation?.getCurrentPosition(
      (pos) => { setCenter([pos.coords.latitude, pos.coords.longitude]); setReady(true); clearTimeout(timer); },
      () => { setReady(true); clearTimeout(timer); },
      { timeout: 3000, maximumAge: 5 * 60 * 1000 }
    );
    return () => clearTimeout(timer);
  }, []);

  return (
    <div>
      <div className="h-40 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700" data-testid="location-picker">
        {ready && (
          <MapContainer center={center} zoom={14} className="h-full w-full">
            <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <ClickToPlace onPick={onChange} />
            {value && <Marker position={[value[1], value[0]]} />}
          </MapContainer>
        )}
      </div>
      <p className={`text-xs mt-1 ${value ? 'text-gray-400' : 'text-primary-600'}`}>
        {value ? 'Pin set. Tap again to move it.' : 'Tap the map to place your event'}
      </p>
    </div>
  );
}
