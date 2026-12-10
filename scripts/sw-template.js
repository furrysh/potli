// Potli's offline copy. Made by scripts/finish-build.mjs; do not edit dist/sw.js by hand.
// It keeps one copy of this release's files on the phone, so Potli opens without
// internet and the code that runs is the code that was installed (review F1).
// It never stores family data: that stays encrypted in IndexedDB.
const VERSION = '__VERSION__';
// The version people see (src/app/version.ts); Settings reads it to say what an update brings.
const APP_VERSION = '__APP_VERSION__';
const FILES = __FILES__;
const CACHE = 'potli-' + VERSION;
// The scanner's paper finder (3.4 MB) has its own store, kept from one release to the next
// while the model is the same, so an update does not download it again. Works offline.
const ML_FILES = __ML_FILES__;
const ML_CACHE = 'scanml-__ML_VERSION__';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() =>
      caches.open(ML_CACHE).then(ml =>
        Promise.all(ML_FILES.map(f => ml.match(f).then(hit => hit || ml.add(new Request(f, {cache: 'reload'}))))).catch(() => {
          // No room or no signal now: the scanner fetches and keeps the files on its first use.
        }),
      ),
    ),
  );
});

// A new release waits until Potli says it may take over (src/app/update.ts): while
// Potli is locked or opening, or when the person taps Update now in Settings.
self.addEventListener('message', event => {
  if (event.data === 'potli-update' && APP_VERSION) self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith('potli-') && k !== CACHE) || (k.startsWith('scanml-') && k !== ML_CACHE)).map(k => caches.delete(k)))).then(() => self.clients.claim()),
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
  if (path.startsWith('scanic-ml/')) {
    const k = './' + path;
    event.respondWith(
      caches.open(ML_CACHE).then(ml =>
        ml.match(k).then(hit => hit || fetch(request).then(res => (res.ok && ML_FILES.includes(k) ? ml.put(k, res.clone()).then(() => res) : res))),
      ),
    );
    return;
  }
  const key = request.mode === 'navigate' && (path === '' || path === 'index.html') ? './' : './' + path;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(key).then(hit => hit || fetch(request))));
});
