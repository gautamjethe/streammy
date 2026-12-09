/* Service worker for go-live push notifications. Kept tiny on purpose: it only shows
   notifications and opens the stream when one is clicked (no offline caching). */

self.addEventListener('push', (event) => {
    let data = {};
    try {
        data = event.data ? event.data.json() : {};
    } catch (e) {
        data = { title: 'Live now', body: event.data ? event.data.text() : '' };
    }

    event.waitUntil(
        self.registration.showNotification(data.title || 'A channel you follow is live', {
            body: data.body || '',
            icon: data.icon || '/favicon.svg',
            badge: '/favicon.svg',
            tag: data.tag || undefined,
            renotify: Boolean(data.tag),
            data: { url: data.url || '/' },
        }),
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const url = new URL(event.notification.data && event.notification.data.url ? event.notification.data.url : '/', self.location.origin);
    // Only ever open pages of this site
    if (url.origin !== self.location.origin) return;

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
            for (const client of clients) {
                if (client.url === url.href && 'focus' in client) return client.focus();
            }
            return self.clients.openWindow(url.href + (url.search ? '&' : '?') + 'ref=notification');
        }),
    );
});
