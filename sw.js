// Keeps the whole app on the phone so it opens and works with no connection.
const VERSION = '6f149f9267', CACHE = 'lw-' + VERSION;
// Each file with the start of its SHA-256 sum. A new version is only kept once every file matches,
// so a half-finished update can never replace a working one.
const FILES = {
 "./": "dea61c6ac6bf1e8a",
 "css/app.css": "c98de34e6b4f0432",
 "data/bank.json": "86b99a641892df8f",
 "fonts/caslon-500.woff2": "e1615d5fc61e712f",
 "fonts/caslon-600.woff2": "fe710bb4cd762b02",
 "icons/apple-touch-icon.png": "6ab3479efdaed30f",
 "icons/icon-192.png": "7f43b4da43fc4787",
 "icons/icon-512.png": "109d454856e0fdb1",
 "icons/icon-maskable.png": "29a98cad4ab6157a",
 "index.html": "dea61c6ac6bf1e8a",
 "js/app.js": "c76f18506d659ab4",
 "js/bank.js": "db0d5a1c191bbce8",
 "js/exam.js": "25be0e8f24cb506b",
 "js/mock.js": "2a446783d0313c25",
 "js/model.js": "955e942399ed342d",
 "js/parts.js": "6d7acd08d868aa5a",
 "js/player.js": "1160e116216baca6",
 "js/practise.js": "4f8e80f76ce08d6d",
 "js/progress.js": "95265cbac7819335",
 "js/question.js": "d3e5b9fa40074444",
 "js/revise.js": "b778bce25f289004",
 "js/router.js": "b4bda786edc5f075",
 "js/settings.js": "4578f37ac21c972b",
 "js/store.js": "670ded7c289e7c2a",
 "js/theme.js": "136d2a3309fe8f03",
 "js/today.js": "b419e59438c49b5f",
 "js/ui.js": "14a0c9e3ada17b06",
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
/** Put one file into this version's copy: from another copy on the phone if it hasn't changed, otherwise from the web. */
async function fill(path, old = []) {
  const want = FILES[path];
  if (await reuse(path, want, old)) return;
  const r = await fetch(`${path}?v=${VERSION}`, { cache: 'reload' }); // the query gets past copies held by the web host
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  const body = await r.arrayBuffer();
  if (await sum(body) !== want) throw new Error(`${path} is from another version`);
  await keep(path, body, r.headers.get('Content-Type'));
}
/** Put back whatever is missing from this version's copy. True if it is whole. An older version that takes over while this one arrives can clear it away. */
async function whole() {
  // Opened afresh for each look: a copy opened before it was deleted still seems to hold its files.
  const gaps = async () => { const c = await caches.open(CACHE), out = []; for (const p of Object.keys(FILES)) if (!await c.match(p)) out.push(p); return out; };
  try { await Promise.all((await gaps()).map(p => fill(p))); } catch { return false; }
  return !(await gaps()).length;
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('lw-')); // its own copy too, if an earlier try got part of the way
  await Promise.all(Object.keys(FILES).map(p => fill(p, old)));
  if (!await whole()) throw new Error('some files are missing');
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const others = (await caches.keys()).filter(k => k.startsWith('lw-') && k !== CACHE);
  // A still newer version may be filling its own copy right now. Then the clearing up is left to that one.
  if (!self.registration.installing && !self.registration.waiting) await Promise.all(others.map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'update') e.waitUntil(whole().then(ok => ok && self.skipWaiting())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const path = e.request.mode === 'navigate' ? './' : url.origin + url.pathname === self.registration.scope ? './' : (url.origin + url.pathname).slice(self.registration.scope.length);
    const find = async () => (await caches.open(CACHE)).match(path);
    let hit = await find();
    if (!hit && Object.hasOwn(FILES, path)) try { await fill(path); hit = await find(); e.waitUntil(whole()); } catch { /* no signal, or the web has moved on to a newer version */ }
    if (hit) return hit;
    try { return await fetch(e.request); } catch { return Response.error(); }
  })());
});
