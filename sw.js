// Keeps the whole app on the phone so it opens and works with no connection.
const VERSION = '7e0921ef44', CACHE = 'lw-' + VERSION;
// Each file with the start of its SHA-256 sum. A new version is only kept once every file matches,
// so a half-finished update can never replace a working one.
const FILES = {
 "./": "a909494f75722bd8",
 "css/app.css": "a5297826e82abfa9",
 "data/bank.json": "90e04578091edafe",
 "fonts/caslon-500.woff2": "e1615d5fc61e712f",
 "fonts/caslon-600.woff2": "fe710bb4cd762b02",
 "icons/apple-touch-icon.png": "6ab3479efdaed30f",
 "icons/icon-192.png": "7f43b4da43fc4787",
 "icons/icon-512.png": "109d454856e0fdb1",
 "icons/icon-maskable.png": "29a98cad4ab6157a",
 "index.html": "a909494f75722bd8",
 "js/app.js": "80b77978e10062b7",
 "js/bank.js": "4502831fb849d1c9",
 "js/mock.js": "ae94192bb89eec8e",
 "js/model.js": "e0f89021560ce542",
 "js/player.js": "a0cfade25891b107",
 "js/question.js": "66994dfd1c24825e",
 "js/router.js": "96e95a4913be180c",
 "js/screens.js": "bc27e42ce9d185b1",
 "js/store.js": "a2c6360b76ec036a",
 "js/theme.js": "e8f32a797976a833",
 "js/ui.js": "0a222090a2605270",
 "manifest.webmanifest": "fbfa7c58f7ac8612"
};

const sum = async body => [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(Object.entries(FILES).map(async ([path, want]) => {
    const r = await fetch(`${path}?v=${VERSION}`, { cache: 'reload' }); // the query gets past copies held by the web host
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    const body = await r.arrayBuffer();
    if (await sum(body) !== want) throw new Error(`${path} is from another version`);
    await c.put(path, new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
  }));
})()));
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lw-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(e.request); } catch { return Response.error(); }
  })());
});
