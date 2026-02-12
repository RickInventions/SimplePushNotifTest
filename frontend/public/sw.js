// frontend/public/sw.js
const CACHE_NAME = 'web-push-demo-v1';

// Install event - cache assets
self.addEventListener('install', (event) => {
  console.log('🔧 Service Worker installing...');
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('🔧 Service Worker activating...');
  event.waitUntil(clients.claim());
});

// Push event - receive push notification
self.addEventListener('push', (event) => {
  console.log('📨 Push event received', event);

  let notificationData = {
    title: 'Default title',
    body: 'Default body',
    icon: 'https://via.placeholder.com/192',
    url: 'https://localhost:3000',
    timestamp: Date.now()
  };

  // Parse the push data
  if (event.data) {
    try {
      const data = event.data.json();
      notificationData = { ...notificationData, ...data };
      console.log('📦 Push data:', data);
    } catch (error) {
      console.error('❌ Failed to parse push data:', error);
    }
  }

  // Notification options
  const options = {
    body: notificationData.body,
    icon: notificationData.icon,
    badge: 'https://via.placeholder.com/96',
    vibrate: [200, 100, 200],
    data: {
      url: notificationData.url,
      timestamp: notificationData.timestamp
    },
    actions: [
      {
        action: 'open',
        title: 'Open App'
      },
      {
        action: 'close',
        title: 'Close'
      }
    ],
    tag: 'web-push-demo',
    renotify: true,
    requireInteraction: true,
    silent: false
  };

  // Show the notification
  event.waitUntil(
    self.registration.showNotification(notificationData.title, options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  console.log('🔔 Notification clicked:', event);

  const notification = event.notification;
  const action = event.action;
  const url = notification.data.url || 'https://localhost:3000';

  notification.close();

  // Handle action buttons
  if (action === 'close') {
    return;
  }

  // Open the app URL
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // Check if app is already open
        for (const client of clientList) {
          if (client.url === url && 'focus' in client) {
            return client.focus();
          }
        }
        // Open new window
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      })
  );
});

// Notification close event
self.addEventListener('notificationclose', (event) => {
  console.log('🔕 Notification closed:', event);
});

// Fetch event - for offline functionality (optional)
self.addEventListener('fetch', (event) => {
  // You can cache assets here if needed
  event.respondWith(fetch(event.request));
});