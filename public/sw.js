/* KisanMitra Service Worker — Offline App Shell & Weather/Soil Cache */

const SHELL_CACHE = 'kisanmitra-shell-v2';
const STATIC_CACHE = 'kisanmitra-static-v2';
const API_CACHE = 'kisanmitra-api-cache-v2';
const ALLOWED_CACHES = new Set([SHELL_CACHE, STATIC_CACHE, API_CACHE]);

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/data/cropCalendar.json',
];

const STATIC_EXT_RE = /\.(?:js|mjs|css|svg|png|jpg|jpeg|webp|ico|json|webmanifest|woff2?)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.allSettled(
        PRECACHE_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response && response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Ignore individual precache failure so SW install completes cleanly
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => !ALLOWED_CACHES.has(key))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

async function handleApiNetworkFirst(request) {
  const cache = await caches.open(API_CACHE);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      await cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      const headers = new Headers(cachedResponse.headers);
      headers.set('X-KisanMitra-SW-Cache', 'true');
      const body = await cachedResponse.arrayBuffer();
      return new Response(body, {
        status: cachedResponse.status,
        statusText: cachedResponse.statusText,
        headers,
      });
    }

    return new Response(
      JSON.stringify({ offline: true, error: 'Offline and no cached data' }),
      {
        status: 503,
        statusText: 'Service Unavailable',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'X-KisanMitra-SW-Cache': 'false',
        },
      }
    );
  }
}

async function handleNavigationRequest(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      const url = new URL(request.url);
      if (url.pathname === '/' || url.pathname === '/index.html') {
        await cache.put(url.pathname, networkResponse.clone());
      }
    }
    return networkResponse;
  } catch {
    const cachedIndex =
      (await cache.match('/index.html')) ||
      (await cache.match('/'));

    if (cachedIndex) {
      return cachedIndex;
    }

    return new Response('Offline — please reconnect to load KisanMitra.', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function handleStaticStaleWhileRevalidate(event, request) {
  const cache = await caches.open(STATIC_CACHE);
  const cachedResponse = await cache.match(request);

  const networkUpdatePromise = fetch(request)
    .then(async (networkResponse) => {
      if (networkResponse && networkResponse.ok) {
        await cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => null);

  if (cachedResponse) {
    event.waitUntil(networkUpdatePromise);
    return cachedResponse;
  }

  const freshResponse = await networkUpdatePromise;
  if (freshResponse) {
    return freshResponse;
  }

  const shellFallback = await caches.match(request);
  if (shellFallback) {
    return shellFallback;
  }

  return new Response('', { status: 504, statusText: 'Offline' });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle http(s) same-origin requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache POST/PUT/DELETE mutations, AI mutation endpoints, or live voice sessions
  if (
    request.method !== 'GET' ||
    url.pathname.startsWith('/api/triage') ||
    url.pathname.startsWith('/api/ask') ||
    url.pathname.startsWith('/api/advisory') ||
    url.pathname.startsWith('/api/voice')
  ) {
    return;
  }

  // Network-first with Cache Storage fallback for weather and soil GET calls
  if (url.pathname === '/api/weather' || url.pathname === '/api/soil') {
    event.respondWith(handleApiNetworkFirst(request));
    return;
  }

  // Do not cache other API routes (e.g., /api/health)
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // App-shell navigation fallback for SPA routes
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigationRequest(request));
    return;
  }

  // Skip Vite dev HMR internals
  if (
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/.vite') ||
    url.searchParams.has('t')
  ) {
    return;
  }

  // Static assets: stale-while-revalidate
  if (
    STATIC_EXT_RE.test(url.pathname) ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/')
  ) {
    event.respondWith(handleStaticStaleWhileRevalidate(event, request));
  }
});
