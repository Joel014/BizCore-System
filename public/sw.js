const CACHE_NAME = 'bizcore-v2-dynamic-cache-v1';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/img/new logo/logofinal2.png'
];

// Install: Cache essential structure
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
    );
    self.skipWaiting();
});

// Activate: Clean old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter((key) => key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

// Fetch: Smart Dynamic Caching (Stale-While-Revalidate)
self.addEventListener('fetch', (event) => {
    // Skip Firebase/Google APIs
    if (event.request.url.includes('firestore.googleapis.com') || 
        event.request.url.includes('identitytoolkit.googleapis.com') ||
        event.request.url.includes('firebasestorage.googleapis.com') ||
        event.request.url.includes('google-analytics')) {
        return;
    }

    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            const fetchPromise = fetch(event.request).then((networkResponse) => {
                // Update cache for successful GET requests
                if (event.request.method === 'GET' && networkResponse && networkResponse.status === 200) {
                    const responseClone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseClone);
                    });
                }
                return networkResponse;
            }).catch(() => {
                // Fallback for failed network (Offline mode)
                return cachedResponse;
            });

            // Return cached response instantly, update in background
            return cachedResponse || fetchPromise;
        })
    );
});
