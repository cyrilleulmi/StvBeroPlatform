// Service worker of the PWA (NF-05). Deliberately lean: data always comes fresh from the server.
// Only when the network is missing does a navigation show the offline page.
const CACHE = 'stv-offline-v1';
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, '/icons/icon.svg'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') {
    return;
  }
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});

// Push (F-19, BEN-10): shows the notification, also when the app is closed. Content from the server:
// { title, body, url, tag }. The tag replaces an older push of the same notification instead of showing it twice.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'STV Bero';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      tag: data.tag,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      lang: 'de-CH',
      data: { url: data.url || '/benachrichtigungen' },
    }),
  );
});

// A tap on the push opens the event in the app (criterion 4): an open window of the app is reused.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const f of windows) {
        if (new URL(f.url).origin === self.location.origin && 'focus' in f) {
          // focus() is only allowed right after a real tap; without it the window still shows the event
          return f.navigate(target).then((g) => (g || f).focus().catch(() => g || f));
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
