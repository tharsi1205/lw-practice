// Keeps the whole app on the phone so it opens and works with no connection.
const VERSION = 'af50a2bae2', CACHE = 'lw-' + VERSION;
// Each file with the start of its SHA-256 sum. A new version is only kept once every file matches,
// so a half-finished update can never replace a working one.
const FILES = {
 "./": "dea61c6ac6bf1e8a",
 "css/app.css": "e8ad0acef8833e3d",
 "data/bank.json": "7fceb0f55e863234",
 "fonts/caslon-500.woff2": "e1615d5fc61e712f",
 "fonts/caslon-600.woff2": "fe710bb4cd762b02",
 "icons/apple-touch-icon.png": "6ab3479efdaed30f",
 "icons/icon-192.png": "7f43b4da43fc4787",
 "icons/icon-512.png": "109d454856e0fdb1",
 "icons/icon-maskable.png": "29a98cad4ab6157a",
 "index.html": "dea61c6ac6bf1e8a",
 "js/app.js": "3d8b5aa59c32d25b",
 "js/bank.js": "db0d5a1c191bbce8",
 "js/exam.js": "4b4a538e060b2ba0",
 "js/mock.js": "6048532cb250de44",
 "js/model.js": "743d88b4a719f806",
 "js/parts.js": "f0005d147207b71f",
 "js/player.js": "7a5a8cf0425fc0d7",
 "js/practise.js": "01c77879ccfbc8b6",
 "js/progress.js": "3ab6f5ed324142c7",
 "js/question.js": "00b3705af924da1c",
 "js/revise.js": "11e8dc548134a33d",
 "js/router.js": "e25a59104fc848d9",
 "js/settings.js": "5bddbd6b62508ed5",
 "js/store.js": "11409742fa6494b8",
 "js/theme.js": "2eaf291f94da0ae5",
 "js/today.js": "da0f4448ad103c4b",
 "js/ui.js": "553d261e3c2c50fc",
 "manifest.webmanifest": "2ef9eee03070cc8f"
};

const sum = async body => [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
const keep = (path, body, type) => caches.open(CACHE).then(c => c.put(path, new Response(body, { headers: { 'Content-Type': type || 'application/octet-stream' } })));
/** A file that hasn't changed is copied from the version already on the phone, so an update downloads very little. */
async function reuse(path, want, old) {
  for (const name of old) {
    const hit = await (await caches.open(name)).match(path), body = await hit?.arrayBuffer();
    if (body && await sum(body) === want) { await keep(path, body, hit.headers.get('Content-Type')); return true; }
  }
  return false;
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('lw-') && k !== CACHE);
  await Promise.all(Object.entries(FILES).map(async ([path, want]) => {
    if (await reuse(path, want, old)) return;
    const r = await fetch(`${path}?v=${VERSION}`, { cache: 'reload' }); // the query gets past copies held by the web host
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    const body = await r.arrayBuffer();
    if (await sum(body) !== want) throw new Error(`${path} is from another version`);
    await keep(path, body, r.headers.get('Content-Type'));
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
