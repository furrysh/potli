// Potli's offline copy. Made by scripts/finish-build.mjs; do not edit dist/sw.js by hand.
// It keeps one copy of this release's files on the phone, so Potli opens without
// internet and the code that runs is the code that was installed (review F1).
// It never stores family data: that stays encrypted in IndexedDB.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'potli-' + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('potli-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Google sign-in, Drive and anything else from another website go straight to the internet.
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope);
  const path = url.pathname.startsWith(scope.pathname) ? url.pathname.slice(scope.pathname.length) : null;
  if (path === null) return;
  // The Google sign-in page always comes fresh from the website.
  if (path === 'google.html') return;
  const key = request.mode === 'navigate' && (path === '' || path === 'index.html') ? './' : './' + path;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(key).then(hit => hit || fetch(request))));
});
