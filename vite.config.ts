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
        name: 'Temple Lab — Physical Deck Trainer',
        short_name: 'Temple Lab',
        description: 'A focused Yu-Gi-Oh! trainer for physical Primite Odion and Blue-Eyes practice',
        theme_color: '#090c12',
        background_color: '#090c12',
        display: 'standalone',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        // The application shell is intentionally substantial: it includes the deterministic duel engine, three full
        // opponent models, curriculum, and the Blue-Eyes physical companion. Keep the JS shell available offline.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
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
