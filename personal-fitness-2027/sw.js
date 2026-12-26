const prefix = 'fitness-' + self.registration.scope + '-',
  cacheName = prefix + 'v1.0.0-rc1'
const files = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'ui.js',
  'core.js',
  'db.js',
  'training.js',
  'nutrition.js',
  'workout.js',
  'plans.js',
  'profile.js',
  'journal.js',
  'analytics.js',
  'coach.js',
  'progress.js',
  'transfer.js',
  'manifest.webmanifest',
  'icons/192.png',
  'icons/512.png',
  'run.webp',
  'hills.webp',
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll(
          files.map((f) => new Request(new URL(f, self.registration.scope), { cache: 'reload' })),
        ),
      ),
  ),
)
self.addEventListener('message', (e) => {
  if (e.data === 'apply') self.skipWaiting()
})
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== cacheName) await caches.delete(k)
      await clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return
  e.respondWith(
    caches
      .open(cacheName)
      .then(
        async (c) =>
          (await c.match(e.request, { ignoreSearch: true })) ||
          fetch(e.request).catch(() =>
            e.request.mode === 'navigate' ? c.match('./') : Response.error(),
          ),
      ),
  )
})
