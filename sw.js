// Keeps the whole app on the phone so it opens and works with no connection.
const VERSION = 'e1ec83aabe', CACHE = 'lw-' + VERSION;
// Each file with the start of its SHA-256 sum. A new version is only kept once every file matches,
// so a half-finished update can never replace a working one.
const FILES = {
 "./": "26124c66bab6585c",
 "css/app.css": "cedf51a935023c8c",
 "data/bank.json": "39a733bc8461536e",
 "fonts/lexend.woff2": "887e92467f452f09",
 "icons/apple-touch-icon.png": "f1eae988a1d025b4",
 "icons/icon-192.png": "a38558abd50b1876",
 "icons/icon-512.png": "4a2815b6b0936793",
 "icons/icon-maskable.png": "6dec168395689e88",
 "index.html": "26124c66bab6585c",
 "js/app.js": "c76f18506d659ab4",
 "js/bank.js": "db0d5a1c191bbce8",
 "js/exam.js": "25be0e8f24cb506b",
 "js/mock.js": "c87deb23e8b0e0d3",
 "js/model.js": "24c58ceec4a1edca",
 "js/parts.js": "02ff0cb01f427aa8",
 "js/player.js": "b4ef3ad575de7885",
 "js/practise.js": "fc3d9d11dea073ec",
 "js/progress.js": "f77f7c6e3fea1a7c",
 "js/question.js": "bee9c896bed6f4ef",
 "js/revise.js": "18e03a354d986c91",
 "js/router.js": "2b3d6b74f5ad0d79",
 "js/settings.js": "ef6fd81437d6b824",
 "js/store.js": "08dffe03be7835fb",
 "js/theme.js": "136d2a3309fe8f03",
 "js/today.js": "3247664d0b643f8c",
 "js/ui.js": "f887e603f7fcc4c9",
 "manifest.webmanifest": "d0bbfcaaa1d08b5e"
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
