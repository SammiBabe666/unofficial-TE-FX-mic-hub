// Nola Drift Ring Ritual · service worker.
// The build step (scripts/build-web.mjs) fills in VERSION and the list of files to keep offline.
const VERSION = '1.2.1-3d85ee087d';
const ASSETS = [
  "./",
  "./usb/",
  "./app.js",
  "./assets/nd-wordmark.png",
  "./core/bpm.js",
  "./core/dsp-worker.js",
  "./core/loopmath.js",
  "./core/prepare.js",
  "./core/resample.js",
  "./core/usbconfig.js",
  "./core/wav.js",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./index.html",
  "./manifest.webmanifest",
  "./platform.js",
  "./player.js",
  "./styles.css",
  "./usb/index.html",
  "./usb/usb.css",
  "./usb/usb.js",
  "./version.js"
];
const OPTIONAL = ["/hub/consent.js?v=2"]; // nice to have offline, never required (e.g. the hub's privacy banner)
const CACHE = `nd-ringritual-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ASSETS.map((a) => new Request(a, { cache: 'reload' })));
    await Promise.all(OPTIONAL.map((a) => c.add(new Request(a, { cache: 'reload' })).catch(() => {})));
    if (!(await self.registration.active)) await self.skipWaiting(); // first install: take over at once
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('nd-ringritual-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    for (const client of await self.clients.matchAll()) client.postMessage({ type: 'offline-status', ready: await allCached(), version: VERSION });
  })());
});

async function allCached() {
  const c = await caches.open(CACHE);
  for (const a of ASSETS) if (!(await c.match(a))) return false;
  return true;
}

self.addEventListener('message', async (e) => {
  if (!e.data) return;
  if (e.data.type === 'skip-waiting') self.skipWaiting();
  if (e.data.type === 'offline-status?' && e.source) e.source.postMessage({ type: 'offline-status', ready: await allCached(), version: VERSION });
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // analytics and other sites are never cached or faked
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./index.html') || await c.match('./') : null);
    if (hit) return hit;
    try { return await fetch(req); }
    catch { return new Response('offline and not saved yet', { status: 503, headers: { 'content-type': 'text/plain' } }); }
  })());
});
