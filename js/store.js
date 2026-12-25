// Everything the student does is kept on this device: localStorage first, with a mirror in
// IndexedDB so that losing one copy does not lose their results, and one untouched copy a day.
const KEY = 'lw.state', REV = 'lw.rev', DB = 'lw-practice', VERSION = 1, DAYS = 7;

export const fresh = () => ({
  v: VERSION, rev: 0, created: Date.now(),
  set: { exam: '', goal: 30, focus: [], theme: 'auto', size: 1, setup: false },
  q: {},          // per question: n tries, c full marks, l last time, r last result, b box, d due, f flagged, g guessed, w still to put right
  ev: [],         // one row per answered part: [time, item, part, right, guessed, source]
  days: {},       // per local day: n questions, m marks, x marks available, ms
  est: {},        // per local day: estimated mark
  sessions: [],   // finished practice sessions
  mocks: [],      // finished mocks with their answers and marks
  cards: {},      // flashcard schedule
  reports: [],    // problems the student has noted with questions
  notes: {},      // the student's own note on a topic: x the words, t when
  cur: null,      // practice session in progress
  mock: null,     // mock in progress
  backup: 0,      // time of the last saved backup
  seen: 0,        // how much of the sign was inked when they last saw it
});

export let S = fresh();
let broken = false, timer = 0, dirty = false;
const heard = { broken: () => {}, changed: () => {} };
/** broken: called when results stop being saved. changed(why): called when newer results turn up, from another window ('window') or a slow mirror ('mirror'). */
export const listen = o => Object.assign(heard, o);
export const storageBroken = () => broken;

/* ---- IndexedDB ---- */
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = r.onblocked = () => no(r.error);
});
/** Run f on the store in one transaction. f may call back with a result, which is resolved once everything is written; undefined if it failed. */
async function within(mode, f) {
  try {
    const db = await open();
    return await new Promise(ok => {
      const t = db.transaction('kv', mode);
      let result;
      f(t.objectStore('kv'), v => { result = v; });
      t.oncomplete = () => { ok(result); db.close(); };
      t.onerror = t.onabort = () => { ok(undefined); db.close(); };
    });
  } catch { return undefined; } // the localStorage copy still stands
}
const read = k => within('readonly', (kv, done) => { const r = kv.get(k); r.onsuccess = () => done(r.result); });
const revOf = text => +(/"rev":(\d+)/.exec(text || '')?.[1] || 0);
/** Write the mirror, but never put older results over newer ones. */
const mirror = (text, rev) => within('readwrite', (kv, done) => { const r = kv.get(KEY); r.onsuccess = () => { if (revOf(r.result) <= rev || !parse(r.result)) kv.put(text, KEY); done(true); }; });

/* One copy a day, taken as the app opens and before anything touches it, and one of whatever a restore or an erase replaces, so that a mistake or a fault can be undone. */
const pad = n => String(n).padStart(2, '0'), dayName = d => `day:${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const keepDay = (text, n, key = dayName(new Date())) => within('readwrite', kv => {
  const had = kv.get(key);
  had.onsuccess = () => {
    if (had.result?.n >= n) return; // a fuller copy is never swapped for an emptier one, but the day's answers so far do go in before an update
    kv.put({ text, n, t: Date.now() }, key);
    const r = kv.getAllKeys();
    r.onsuccess = () => { const all = r.result.filter(k => String(k).startsWith('day:')).sort(), isDay = k => k.length === 14; [...all.filter(isDay).slice(0, -DAYS), ...all.filter(k => !isDay(k)).slice(0, -3)].forEach(k => kv.delete(k)); };
  };
});
export const keepToday = () => { if (S.ev.length) keepDay(JSON.stringify(S), S.ev.length); };
const keepThis = () => { if (S.ev.length) keepDay(JSON.stringify(S), S.ev.length, `${dayName(new Date())} ${Date.now()}`); };
/** The copies, newest first: { t, n answers, state }. */
export async function copies() {
  const all = await within('readonly', (kv, done) => { const out = [], c = kv.openCursor(); c.onsuccess = () => { const at = c.result; if (!at) return done(out); if (String(at.key).startsWith('day:')) out.push(at.value); at.continue(); }; });
  return (all || []).filter(c => c?.n).sort((a, b) => b.t - a.t).map(c => ({ t: num(c.t), n: num(c.n), state: () => parse(c.text) }));
}

/* ---- checking what is read back, so a damaged copy can't stop the app from opening ---- */
const num = (v, lo = 0, or = 0) => (Number.isFinite(v) && v >= lo ? v : or);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const list = v => (Array.isArray(v) ? v : []);
const str = (v, or = '') => (typeof v === 'string' ? v : or);
const map = (v, f) => Object.fromEntries(Object.entries(obj(v)).map(([k, x]) => [k, f(x, k)]).filter(e => e[1] != null));
const isObj = v => v === obj(v);
const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k);
const isKind = k => k === 'short' || [1, 2, 3, 4].includes(k);
const again = o => (isObj(o) ? { ...o } : null);
const answers = a => (Array.isArray(a) ? a.map(x => (Array.isArray(x) ? x : null)) : []);
const result = r => (isObj(r) && str(r.id) ? { ...r, marks: num(r.marks), max: num(r.max), ans: answers(r.ans), ...(r.ms != null && { ms: num(r.ms) }) } : null);

function clean(x) {
  if (!isObj(x)) return null;
  const f = fresh(), s = obj(x.set);
  const record = q => { if (!isObj(q)) return null; const o = { n: num(q.n), c: num(q.c) }; for (const k of ['b', 'l', 'r', 'd', 'f', 'g', 'w']) if (Number.isFinite(q[k])) o[k] = q[k]; return o; };
  const session = c => (isObj(c) ? { ...c, t: num(c.t), title: str(c.title, 'Practice'), again: again(c.again), seed: str(c.seed), before: map(c.before, b => (Array.isArray(b) ? b : null)) } : null);
  const cur = session(x.cur), mock = isObj(x.mock) && isKind(x.mock.k) ? x.mock : null;
  return {
    ...f, ...x, v: VERSION, rev: num(x.rev), created: num(x.created, 1, f.created), backup: num(x.backup), seen: num(x.seen),
    set: {
      ...s, exam: isDay(s.exam) ? s.exam : '', goal: num(s.goal, 1, 30), focus: list(s.focus).filter(a => /^[A-H]$/.test(a)),
      theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto', size: num(s.size, .8, 1), setup: !!s.setup || list(x.ev).length > 0,
      ...(s.size20 != null && { size20: [10, 20, 30].includes(s.size20) ? s.size20 : 20 }),
      ...(s.opt && { opt: { n: num(obj(s.opt).n, 1, 10), type: ['all', '1', '2', 'scenario'].includes(obj(s.opt).type) ? s.opt.type : 'all', source: ['mix', 'new', 'missed'].includes(obj(s.opt).source) ? s.opt.source : 'mix' } }),
    },
    q: map(x.q, record),
    ev: list(x.ev).filter(e => Array.isArray(e) && Number.isFinite(e[0]) && str(e[1])).map(e => [e[0], e[1], num(e[2]), e[3] ? 1 : 0, e[4] ? 1 : 0, e[5] === 'm' ? 'm' : 'p']),
    days: map(x.days, (d, k) => (isDay(k) && isObj(d) ? { n: num(d.n), m: num(d.m), x: num(d.x), ms: num(d.ms) } : null)),
    est: map(x.est, (n, k) => (isDay(k) && n >= 0 && n <= 100 ? Math.round(n) : null)),
    sessions: list(x.sessions).map(session).filter(Boolean).map(c => ({ ...c, n: num(c.n), right: num(c.right), marks: num(c.marks), max: num(c.max, 1, 1), ms: num(c.ms), sec: list(c.sec).length === 2 ? c.sec.map(v => num(v)) : null, ...(c.res && { res: list(c.res).map(result).filter(Boolean) }) })),
    mocks: list(x.mocks).filter(m => isObj(m) && isKind(m.k)).map(m => ({ ...m, t: num(m.t), used: num(m.used), ids: list(m.ids).filter(i => str(i)), ans: map(m.ans, answers), flags: obj(m.flags), seed: str(m.seed), ...(m.got && { got: map(m.got, g => (Array.isArray(g) ? [num(g[0]), num(g[1], 1, 1)] : null)) }) })),
    cards: map(x.cards, c => (isObj(c) ? { b: num(c.b), d: num(c.d) } : null)),
    reports: list(x.reports).filter(r => isObj(r) && str(r.id)).map(r => ({ id: r.id, note: str(r.note), t: num(r.t) })),
    notes: map(x.notes, n => (isObj(n) && str(n.x).trim() ? { x: n.x.trim().slice(0, 3000), t: num(n.t) } : null)),
    cur: cur && list(cur.ids).length ? { ...cur, ids: cur.ids.filter(i => str(i)), i: num(cur.i), res: list(cur.res).map(result).filter(Boolean), ans: answers(cur.ans), shown: !!cur.shown, t: num(cur.t), started: num(cur.started), sec: num(cur.sec) } : null,
    mock: mock && list(mock.ids).length ? { ...mock, ids: mock.ids.filter(i => str(i)), i: num(mock.i), ans: map(mock.ans, answers), flags: obj(mock.flags), left: num(mock.left, -60, 60), total: num(mock.total, 1, 7200), seed: str(mock.seed), t: num(mock.t) } : null,
  };
}
// Results saved by a later version are read as far as they can be, rather than treated as damaged.
const parse = t => { try { const x = JSON.parse(t); return x && x.v >= VERSION && Array.isArray(x.ev) ? clean(x) : null; } catch { return null; } };

/* ---- reading and writing ---- */
export async function load() {
  let text = null, a = null;
  try { text = localStorage.getItem(KEY); a = parse(text); } catch { broken = true; }
  // With no local copy the mirror may hold everything, so give it time before deciding there is nothing.
  const reading = read(KEY), slow = {}, got = await Promise.race([reading, new Promise(r => setTimeout(r, a ? 1500 : 12000, slow))]);
  const b = got === slow ? null : parse(got);
  const best = a && b ? (b.rev > a.rev ? b : a) : a || b;
  if (text && !a) try { localStorage.setItem(KEY + '.damaged', text); } catch { /* nothing more to be done */ }
  if (best) S = best;
  if (best?.ev.length) keepDay(best === a ? text : got, best.ev.length);
  if (best && best !== a) save(); // one copy was lost or behind, so write both again
  if (got === slow) reading.then(late => { const c = parse(late); if (c && c.rev > S.rev) { S = c; save(); heard.changed('mirror'); } });
  look();
  return S;
}

const written = () => { try { return +localStorage.getItem(REV) || 0; } catch { return 0; } };
/** Take over results saved by another window of the app. True if there were any. */
export function catchUp() {
  if (written() <= S.rev) return false;
  let x = null;
  try { x = parse(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  if (!x || x.rev <= S.rev) return false;
  S = x;
  return true;
}
export function save() {
  if (catchUp()) return heard.changed('window'); // never write over something newer
  S.rev++;
  const text = JSON.stringify(S);
  try { localStorage.setItem(KEY, text); localStorage.setItem(REV, S.rev); broken = false; } catch { if (!broken) { broken = true; heard.broken(); } }
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}
export function flush() {
  clearTimeout(timer);
  if (!dirty) return Promise.resolve(true);
  dirty = false;
  return Promise.race([mirror(JSON.stringify(S), S.rev), new Promise(r => setTimeout(r, 3000))]); // the phone can leave a write hanging
}

export function look() {
  const r = document.documentElement, { theme, size } = S.set;
  if (theme === 'auto') delete r.dataset.theme; else r.dataset.theme = theme;
  r.style.setProperty('--scale', Math.min(1.5, size * (window.lwBig || 1)));
  try { localStorage.setItem('lw.look', JSON.stringify({ theme, size })); } catch { /* cosmetic only */ }
}

export async function protect() {
  try {
    if (!navigator.storage?.persist) return null;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch { return null; }
}

export const exportText = () => JSON.stringify({ app: 'lw-practice', saved: new Date().toISOString(), state: S });
/** { state, saved } for a good backup, or { problem: 'newer' | 'other' }. */
export function readBackup(text) {
  let x;
  try { x = JSON.parse(text); } catch { return { problem: 'other' }; }
  if (x?.app !== 'lw-practice' || !x.state) return { problem: 'other' };
  if (x.state.v > VERSION) return { problem: 'newer' };
  const state = parse(JSON.stringify(x.state)), saved = Date.parse(x.saved);
  return state ? { state, saved: Number.isFinite(saved) ? saved : 0 } : { problem: 'other' };
}
export function restore(state) { keepThis(); const rev = Math.max(S.rev, state.rev, written()); S = state; S.rev = rev; save(); look(); }
export function wipe() { keepThis(); const { theme, size } = S.set, rev = Math.max(S.rev, written()); S = fresh(); S.rev = rev; S.set.theme = theme; S.set.size = size; save(); }
