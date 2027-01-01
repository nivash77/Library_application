import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite dev server for the React frontend.
// - `npm run dev` serves on http://localhost:5173 with hot reload.
// - In API mode, requests default to http://localhost:8080 (set VITE_API_BASE_URL).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
