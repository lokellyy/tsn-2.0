// Where the API lives. Empty in development (Vite proxies /api and /socket.io).
// In production on a separate host, set VITE_API_URL, e.g. https://nexus-api.onrender.com
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
