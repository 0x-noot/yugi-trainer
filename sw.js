// Retire the former Temple Lab worker at its original URL and scope.
// Keep this file available: returning 404 leaves old active workers installed.
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const runtimeCaches = new Set(['card-images', 'google-fonts-css', 'google-fonts-files']);
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith('workbox-precache-') || runtimeCaches.has(name))
      .map(name => caches.delete(name)));

    // Replace the old controller before refreshing its open pages.
    await self.clients.claim();
    await self.registration.unregister();
    const windows = await self.clients.matchAll({ type: 'window' });
    await Promise.all(windows.map(client => {
      const url = new URL(client.url);
      if (url.origin !== self.location.origin) return;
      if (url.hash.startsWith('#/')) url.hash = '';
      return client.navigate(url.href);
    }));
  })());
});
