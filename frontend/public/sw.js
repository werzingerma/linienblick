self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('push', (event) => {
  const notice = event.data?.json();
  const dir = notice?.direction === 'back' ? 'back' : 'there';
  event.waitUntil(
    self.registration.showNotification('Linienblick · ' + (dir === 'back' ? 'Rückweg' : 'Hinweg'), {
      body: notice?.text || 'Deine Verbindung hat sich geändert.',
      tag: 'way-' + dir,
      icon: '/icon-192.png',
      data: { dir },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const dir = event.notification.data?.dir === 'back' ? 'back' : 'there';
  event.waitUntil(
    (async () => {
      for (const client of await self.clients.matchAll({ type: 'window' })) {
        if (new URL(client.url).origin === self.location.origin) {
          client.postMessage({ type: 'way', dir });
          return client.focus();
        }
      }
      return self.clients.openWindow('/?way=' + dir);
    })(),
  );
});
