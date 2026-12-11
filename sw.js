
const CACHE_NAME = 'uoitc-smart-suite-v7';

// Comprehensive list of all internal and external resources
const PRECACHE_URLS = [
    '/',
    '/index.html',
    '/index.js',
    '/App.js',
    '/types.js',
    '/manifest.json',
    '/styles.css',
    '/index.css',
    '/uoitc-192.png',
    '/uoitc-512.png',
    '/icon-48.png',
    '/components/PlatformHeader.js',
    '/components/Sidebar.js',
    '/components/DocumentScannerApp.js',
    '/components/DocumentGeneratorApp.js',
    '/components/ChatbotApp.js',
    '/components/CameraView.js',
    '/components/EditView.js',
    '/components/ResultView.js',
    '/components/ControlPanel.js',
    '/components/OcrResultModal.js',
    '/components/GalleryModal.js',
    '/components/DocumentDetailsModal.js',
    '/components/WorkflowApp.js',
    '/components/WorkflowEditorModal.js',
    '/components/WorkflowTimeline.js',
    '/components/SelectWorkflowModal.js',
    '/components/EmployeeDataApp.js',
    '/components/ContextMenu.js',
    '/components/MessagingInterface.js',
    '/components/ConversationList.js',
    '/components/ChatWindow.js',
    '/components/NewChatView.js',
    '/components/HomePage.js',
    '/components/AdminApp.js',
    '/components/PrivacyPolicy.js',
    '/components/Spinner.js',
    '/components/icons.js',
    '/components/SignaturePadModal.js',
    '/components/SendDocumentModal.js',
    '/contexts/LocalizationContext.js',
    '/contexts/AuthContext.js',
    '/contexts/NotificationContext.js',
    '/contexts/WebSocketContext.js',
    '/locales/en.json',
    '/locales/ar.json',
    '/utils/imageProcessing.js',
    '/utils/db.js',
    '/utils/pushNotifications.js',
    '/services/geminiService.js',
    '/services/googleDriveService.js',
    
    // External Libraries from CDNs
    'https://docs.opencv.org/4.9.0/opencv.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
    'https://cdn.tailwindcss.com',

    // Import Map Dependencies
    'https://aistudiocdn.com/react-dom@^19.1.1/',
    'https://aistudiocdn.com/react@^19.1.1',
    'https://aistudiocdn.com/react/index.js',
    'https://aistudiocdn.com/path@^0.12.7',
    'https://aistudiocdn.com/vite@^7.1.6',
    'https://aistudiocdn.com/@vitejs/plugin-react@^5.0.3',
    'https://aistudiocdn.com/@react-oauth/google@^0.12.2',
    'https://aistudiocdn.com/url@^0.11.4'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[Service Worker] Precaching critical assets');
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => self.skipWaiting())
      .catch(err => console.error('[Service Worker] Precache error:', err))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignore non-http/https requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  
  // Ignore Range requests (audio/video buffering)
  if (request.headers.has('range')) return;

  // For API calls, always attempt network first
  if (url.pathname.startsWith('/api/')) {
    return;
  }
  
  // Cache-first strategy for static assets and known CDN libraries
  const isCdnAsset = PRECACHE_URLS.some(pUrl => request.url.includes(pUrl)) || 
                     url.hostname.includes('aistudiocdn.com') || 
                     url.hostname.includes('cdnjs.cloudflare.com') ||
                     url.hostname.includes('cdn.tailwindcss.com');

  if (isCdnAsset) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        
        return fetch(request).then(networkResponse => {
            if (networkResponse.ok) {
                const responseToCache = networkResponse.clone();
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(request, responseToCache);
                });
            }
            return networkResponse;
        });
      })
    );
    return;
  }

  // Default strategy: Network first, fallback to cache
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (request.method === 'GET' && networkResponse.ok) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(request);
      })
  );
});

// --- Push Notification Handlers ---
const messageChannel = new BroadcastChannel('notification-channel');

self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data.json();
  } catch (e) {
    data = { title: 'New Notification', body: 'Something new happened!', data: { url: '/' } };
  }

  messageChannel.postMessage({ type: 'refetch-notifications' });
  
  const promiseChain = self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true
  }).then(windowClients => {
    const pushConversationId = data.data?.conversationId;
    if (pushConversationId) {
      for (const client of windowClients) {
        const clientUrl = new URL(client.url);
        if (client.visibilityState === 'visible' && clientUrl.searchParams.get('conversationId') === pushConversationId) {
          return; 
        }
      }
    } else {
      const isAppVisible = windowClients.some(client => client.visibilityState === 'visible');
      if (isAppVisible) return;
    }

    return self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/uoitc-192.png',
      badge: '/uoitc-192.png',
      data: data.data || { url: '/' }
    });
  });

  event.waitUntil(promiseChain);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notificationData = event.notification.data;
  const urlToOpen = new URL(notificationData.url || '/', self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
          if (client.url.split('?')[0] === urlToOpen.split('?')[0] && 'focus' in client) {
              if ('navigate' in client && client.navigate) client.navigate(urlToOpen);
              return client.focus();
          }
      }
      if (clients.openWindow) return clients.openWindow(urlToOpen);
    })
  );
});
