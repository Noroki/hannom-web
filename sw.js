'use strict';

const CACHE_SHELL = 'hannom-shell-v2';
const CACHE_DATA = 'hannom-data-v2';
const CACHE_FONTS = 'hannom-fonts-v1';
const ACTIVE_CACHES = new Set([CACHE_SHELL, CACHE_DATA, CACHE_FONTS]);

const SHELL_PRECACHE = ['./', 'index.html', 'manifest.webmanifest', 'favicon.png', 'apple-touch-icon.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_SHELL)
      .then(cache => cache.addAll(SHELL_PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith('hannom-') && !ACTIVE_CACHES.has(k))
            .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

function isTranslationApi(url) {
  return url.hostname === 'translate.googleapis.com' ||
         url.hostname === 'api.mymemory.translated.net';
}

function isFontAsset(url) {
  return url.pathname.endsWith('.woff2') &&
         (url.origin === self.location.origin ||
          (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/Noroki/hannom-web@')));
}

function isDataAsset(url) {
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.includes('/Noroki/hannom-web-data@')) {
    return true;
  }
  return url.origin === self.location.origin && url.pathname.includes('/data/') && url.pathname.endsWith('.js');
}

function canCache(response) {
  return response && (response.ok || response.type === 'opaque');
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const resp = await fetch(request);
  if (canCache(resp)) cache.put(request, resp.clone()).catch(() => {});
  return resp;
}

async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request).then(resp => {
    if (canCache(resp)) cache.put(request, resp.clone()).catch(() => {});
    return resp;
  }).catch(() => cached);

  if (cached) {
    event.waitUntil(networkPromise);
    return cached;
  }
  const resp = await networkPromise;
  if (resp) return resp;
  return new Response('Offline', { status: 503, statusText: 'Offline' });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (isTranslationApi(url)) return;

  if (isFontAsset(url)) {
    event.respondWith(cacheFirst(req, CACHE_FONTS));
    return;
  }

  if (isDataAsset(url)) {
    event.respondWith(staleWhileRevalidate(req, CACHE_DATA, event));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(req, CACHE_SHELL, event));
  }
});
