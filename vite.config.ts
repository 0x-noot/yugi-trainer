import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Duel Flight School',
        short_name: 'Flight School',
        description: 'Primite Traps Yu-Gi-Oh! training simulator',
        theme_color: '#0a0a10',
        background_color: '#0a0a10',
        display: 'standalone',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        // The card data (≈470 cards: the deck, the meta decks and the player's whole collection) makes the app bundle
        // larger than Workbox's 2 MiB default: keep precaching it.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // The app shell is precached; fonts and card images are cached the first time they are seen so the app keeps
        // its look offline (Google Fonts CSS + files, and public/cards + public/art).
        runtimeCaching: [
          { urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i, handler: 'StaleWhileRevalidate', options: { cacheName: 'google-fonts-css' } },
          { urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i, handler: 'CacheFirst', options: { cacheName: 'google-fonts-files', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } } },
          { urlPattern: ({ url }) => /^\/(cards|art)\/[^/]+\.jpg$/.test(url.pathname), handler: 'CacheFirst', options: { cacheName: 'card-images', expiration: { maxEntries: 700, maxAgeSeconds: 60 * 60 * 24 * 180 } } },
        ],
      },
    }),
  ],
  server: { port: 5173 },
});
