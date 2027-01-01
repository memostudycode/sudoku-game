// Cache only static app assets. Never cache auth callbacks or API responses.
const cacheName = 'sudoku-shell-v1';
const assets = ['index.html','storage.js','backup.js','learning.js','puzzle-engines.js',
  'nonogram-engine.js','auth.js','sync.js','cloud-config.js'].map(name => new URL(name,self.registration.scope).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.search || url.origin !== self.location.origin) return;
  const entry = new URL(self.registration.scope);
  const key = [entry.pathname,entry.pathname+'app'].includes(url.pathname) ? assets[0] : url.href;
  if (!assets.includes(key)) return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.open(cacheName)).match(key)));
});
