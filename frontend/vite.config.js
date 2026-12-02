import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Where the dev server sends /api calls. Override with API_URL if 5000 is taken.
const apiUrl = process.env.API_URL || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': { target: apiUrl, changeOrigin: true },
      '/uploads': { target: apiUrl, changeOrigin: true },
      '/socket.io': { target: apiUrl, ws: true, changeOrigin: true },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
  },
});
