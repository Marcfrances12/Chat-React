import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, /api y /socket.io se redirigen al backend (puerto 4000).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // accesible desde otros equipos de la red local
    proxy: {
      '/api': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
      '/uploads': 'http://localhost:4000',
    },
  },
});
