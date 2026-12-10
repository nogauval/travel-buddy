/* ==========================================================================
   הטיול הגדול (Big Trip Asia) — Offline-First Service Worker
   Supports iOS 16.4+ Standalone PWAs, OSM Map Tile Caching & Push Alerts
   ========================================================================== */

const APP_CACHE = 'bigtrip-app-v15';
const ASSET_CACHE = 'bigtrip-assets-v1';
const TILE_CACHE = 'bigtrip-tiles-v1';
const IMG_CACHE = 'bigtrip-images-v1';

const MAX_TILES = 360;
const MAX_IMAGES = 260;

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './splash-logo.png'
];

const EXTERNAL_PRECACHE = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://fonts.googleapis.com/css2?family=Assistant:wght@400;500;600;700;800&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const appCache = await caches.open(APP_CACHE);
      await appCache.addAll(APP_SHELL);

      const assetCache = await caches.open(ASSET_CACHE);
      await Promise.allSettled(
        EXTERNAL_PRECACHE.map(async (url) => {
          try {
            const resp = await fetch(url, { mode: 'cors' });
            if (resp.ok) await assetCache.put(url, resp);
          } catch (_) {
            // Non-fatal if offline during initial install
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([APP_CACHE, ASSET_CACHE, TILE_CACHE, IMG_CACHE]);
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => !validCaches.has(k)).map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

async function trimCache(cacheName, maxItems) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length > maxItems) {
    const excess = keys.length - maxItems;
    for (let i = 0; i < excess; i++) {
      await cache.delete(keys[i]);
    }
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1. Never cache Google Sheets live CSV sync (always fetch fresh when online)
  if (
    url.hostname.includes('docs.google.com') ||
    url.hostname.includes('sheets.googleapis.com') ||
    url.hostname.includes('googleusercontent.com')
  ) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
    return;
  }

  // 2. OpenStreetMap & Carto Map Tiles -> Cache First with LRU cap for offline maps
  if (
    url.hostname.includes('tile.openstreetmap.org') ||
    url.hostname.includes('basemaps.cartocdn.com')
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(TILE_CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const resp = await fetch(req);
          if (resp && (resp.ok || resp.type === 'opaque')) {
            cache.put(req, resp.clone());
            trimCache(TILE_CACHE, MAX_TILES);
          }
          return resp;
        } catch (_) {
          // Return transparent 1x1 PNG so Leaflet doesn't flash broken tile icons offline
          return new Response(
            Uint8Array.from([
              137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0,
              0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196, 137, 0, 0, 0, 10,
              73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10, 45,
              180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130
            ]),
            { headers: { 'Content-Type': 'image/png' } }
          );
        }
      })()
    );
    return;
  }

  // 3. Google Fonts & Leaflet CDN -> Cache First, refresh in background
  if (
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('unpkg.com')
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((resp) => {
            if (resp && (resp.ok || resp.type === 'opaque')) {
              cache.put(req, resp.clone());
            }
            return resp;
          })
          .catch(() => null);
        return cached || (await networkPromise) || new Response('', { status: 504 });
      })()
    );
    return;
  }

  // 4. Remote Images (Attraction thumbnails incl. Wikimedia/Wikipedia) -> Cache First with LRU cap
  if ((req.destination === 'image' && url.origin !== self.location.origin) || url.hostname.includes('wikimedia.org')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(IMG_CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const resp = await fetch(req);
          if (resp && (resp.ok || resp.type === 'opaque')) {
            cache.put(req, resp.clone());
            trimCache(IMG_CACHE, MAX_IMAGES);
          }
          return resp;
        } catch (_) {
          return new Response('', { status: 404 });
        }
      })()
    );
    return;
  }

  // 5. App Shell / Same-Origin -> Network-First for HTML navigations (instant updates online, full offline fallback) & SWR for icons
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(APP_CACHE);
          try {
            const net = await fetch(req);
            if (net && net.ok) cache.put(req, net.clone());
            return net;
          } catch (_) {
            return (await cache.match(req)) || (await cache.match('./index.html')) || new Response('Offline', { status: 503 });
          }
        })()
      );
      return;
    }

    event.respondWith(
      (async () => {
        const cache = await caches.open(APP_CACHE);
        const cached = await cache.match(req);
        const fetchPromise = fetch(req)
          .then((resp) => {
            if (resp && resp.ok) {
              cache.put(req, resp.clone());
            }
            return resp;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(fetchPromise);
          return cached;
        }
        const net = await fetchPromise;
        return net || new Response('Offline', { status: 503 });
      })()
    );
  }
});

// ==========================================================================
// Push Notifications & Local SW-Dispatched Smart Alerts (iOS 16.4+ PWA)
// ==========================================================================
self.addEventListener('push', (event) => {
  let data = {
    title: 'הטיול הגדול — תזכורת',
    body: 'יש לך משימת הזמנה קרובה לטיול.',
    tag: 'bigtrip-push',
    itemId: null,
    tab: 'transit'
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch (_) {
      data.body = event.data.text();
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: data.tag,
      renotify: true,
      dir: data.dir || 'rtl',
      lang: data.lang || 'he',
      data: { itemId: data.itemId, tab: data.tab }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const payload = event.notification.data || {};
  event.waitUntil(
    (async () => {
      const clientsList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });
      for (const client of clientsList) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'NOTIFICATION_OPEN_ITEM',
            itemId: payload.itemId || null,
            tab: payload.tab || 'transit'
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow('./index.html');
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (msg.type === 'SHOW_NOTIFICATION') {
    event.waitUntil(
      self.registration.showNotification(msg.title || 'הטיול הגדול', {
        body: msg.body || '',
        icon: './icon-192.png',
        badge: './icon-192.png',
        tag: msg.tag || 'bigtrip-alert',
        renotify: true,
        dir: msg.dir || 'rtl',
        lang: msg.lang || 'he',
        data: { itemId: msg.itemId || null, tab: msg.tab || 'transit' }
      })
    );
    return;
  }

  if (msg.type === 'PRECACHE_TILES' && Array.isArray(msg.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(TILE_CACHE);
        let cachedCount = 0;
        for (const tileUrl of msg.urls.slice(0, 60)) {
          try {
            const existing = await cache.match(tileUrl);
            if (!existing) {
              const resp = await fetch(tileUrl);
              if (resp && (resp.ok || resp.type === 'opaque')) {
                await cache.put(tileUrl, resp);
                cachedCount++;
              }
            } else {
              cachedCount++;
            }
          } catch (_) {
            // Skip failed tile
          }
        }
        await trimCache(TILE_CACHE, MAX_TILES);
        if (event.source) {
          event.source.postMessage({
            type: 'PRECACHE_TILES_DONE',
            count: cachedCount
          });
        }
      })()
    );
  }
});
