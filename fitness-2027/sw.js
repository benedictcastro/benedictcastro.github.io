// Bump BUILD whenever any shell file changes. Keep the last approved shell
// across natural worker activation when the last window closes.
const BUILD = '2.0.0-1';
const scope = self.registration.scope,
  prefix = 'personal-fitness:' + scope + '|';
const candidate = prefix + BUILD,
  meta = prefix + 'approval',
  pointer = scope + '__approved';
const paths = [
  'index.html',
  'style.css',
  'tokens.css',
  'js/appearance.js',
  'manifest.webmanifest',
  'js/core.js',
  'js/storage.js',
  'js/ui.js',
  'js/plan.js',
  'js/logger.js',
  'js/trends.js',
  'js/app.js',
  'assets/apple.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/maskable.png',
  'assets/trail.webp',
  'assets/strength.webp',
  'assets/cardio.webp',
  'data/initial-workout-plan.json',
];
const urls = paths.map((p) => new URL(p, scope).href);
async function approved() {
  const r = await (await caches.open(meta)).match(pointer);
  return r ? await r.text() : null;
}
async function setApproved() {
  await (await caches.open(meta)).put(pointer, new Response(candidate));
}
async function verified(name) {
  if (!name) return false;
  const c = await caches.open(name);
  // A naturally activated worker may still be serving the approved v1 shell.
  const files =
    name === prefix + '1.0.0-4'
      ? urls.filter(
          (u) =>
            !['tokens.css', 'js/appearance.js', 'assets/strength.webp', 'assets/cardio.webp'].some(
              (p) => u === scope + p,
            ),
        )
      : urls;
  return (await Promise.all(files.map((url) => c.match(url)))).every((r) => r?.ok);
}
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(candidate);
      await c.addAll(urls.map((url) => new Request(url, { cache: 'reload' })));
      if (!(await verified(candidate))) throw Error('Incomplete app shell');
      if (!(await approved())) await setApproved();
    })(),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      const current = await approved();
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && ![meta, current, candidate].includes(key))
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (e) =>
  e.waitUntil(
    (async () => {
      const port = e.ports[0];
      if (e.data === 'check') {
        const name = await approved();
        port.postMessage({ ready: await verified(name), pending: name !== candidate });
      }
      if (e.data === 'apply' && (await verified(candidate))) {
        await setApproved();
        await self.skipWaiting();
        port.postMessage(true);
      }
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url);
  url.hash = '';
  if (req.method !== 'GET' || !url.href.startsWith(scope) || url.search) return;
  const target = req.mode === 'navigate' && url.href === scope ? scope + 'index.html' : url.href;
  if (!urls.includes(target)) return;
  e.respondWith(
    (async () => {
      const name = await approved();
      const response = name && (await (await caches.open(name)).match(target));
      return response || fetch(req);
    })(),
  );
});
