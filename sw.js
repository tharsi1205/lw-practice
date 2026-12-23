// Keeps the whole app on the phone so it opens and works with no connection.
const VERSION = '5ea2942485', CACHE = 'lw-' + VERSION;
// Each file with the start of its SHA-256 sum. A new version is only kept once every file matches,
// so a half-finished update can never replace a working one.
const FILES = {
 "./": "dea61c6ac6bf1e8a",
 "css/app.css": "50f3118d37bb7057",
 "data/bank.json": "5a9845a5f59cfc19",
 "fonts/caslon-500.woff2": "e1615d5fc61e712f",
 "fonts/caslon-600.woff2": "fe710bb4cd762b02",
 "icons/apple-touch-icon.png": "6ab3479efdaed30f",
 "icons/icon-192.png": "7f43b4da43fc4787",
 "icons/icon-512.png": "109d454856e0fdb1",
 "icons/icon-maskable.png": "29a98cad4ab6157a",
 "index.html": "dea61c6ac6bf1e8a",
 "js/app.js": "1d3f5e27a78c0a49",
 "js/bank.js": "db0d5a1c191bbce8",
 "js/exam.js": "8af96d7eaf7aae11",
 "js/mock.js": "14436c47cddb4fbb",
 "js/model.js": "3a546f83664aaef0",
 "js/parts.js": "aa92a704be7fa81d",
 "js/player.js": "d0a49ab465e058af",
 "js/practise.js": "6e9c2e1fcfe9516f",
 "js/progress.js": "5de5ba47b75abf62",
 "js/question.js": "21b748cc60cc025b",
 "js/revise.js": "12ae43332fbcaddd",
 "js/router.js": "b4bda786edc5f075",
 "js/settings.js": "4578f37ac21c972b",
 "js/store.js": "670ded7c289e7c2a",
 "js/theme.js": "136d2a3309fe8f03",
 "js/today.js": "2ef63e1e9d386f10",
 "js/ui.js": "36a1c63ea029eb5a",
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
