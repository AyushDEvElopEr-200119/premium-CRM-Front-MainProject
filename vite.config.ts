import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Same origin as the page, so the API can keep the refresh token in a first-party httpOnly cookie.
    proxy: {
      '/api': { target: 'http://localhost:3007', changeOrigin: true },
      '/uploads': { target: 'http://localhost:3007', changeOrigin: true },
      '/health': { target: 'http://localhost:3007', changeOrigin: true },
    },
    // Redis writes dump.rdb here every few minutes; watching it rebuilt the stylesheet and flashed the page
    watch: { ignored: ['**/dump.rdb', '**/*.rdb'] },
  },
})
