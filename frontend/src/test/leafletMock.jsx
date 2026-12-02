// Leaflet needs a real browser layout engine, so tests swap the map pieces for plain elements.
export const MapContainer = ({ children }) => <div data-testid="map">{children}</div>;
export const TileLayer = () => null;
export const Circle = () => null;
export const Popup = ({ children }) => <div>{children}</div>;
export const Marker = ({ children, eventHandlers }) => (
  <div data-testid="marker" onClick={eventHandlers?.click}>{children}</div>
);
export const useMapEvents = () => null;
