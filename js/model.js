// Marking, spaced repetition, weak-point tracking, session building and mock scoring.
// Pure functions over the saved state, so they can be tested without a browser.
import { AREAS, bank } from './bank.js';

export const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const midnight = (t = Date.now(), plus = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime(); };
export const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
export const daysTo = (s, now = Date.now()) => (s ? Math.round((parseDay(s) - midnight(now)) / DAY) : null);

// Rough share of the exam's marks each area carries. ACCA publishes no split, so this follows
// the size of each area and the split in ACCA's own specimen exam. The four mocks carry the same shares.
export const SHARE = { A: .10, B: .26, C: .10, D: .18, E: .10, F: .12, G: .06, H: .08 };
export const MINUTES_PER_MARK = 1.2;
const GAPS = [3, 5, 7, 7, 12, 25];
const REPEAT = [.2, .3]; // share of a session that repeats questions already seen, while there are new ones left: more of them once mistakes pile up
export const CLOSE = 10; // the last days before the exam: a mistake comes back after two days, then after one, and mistakes get up to half of a session
export const ENOUGH = 40;

/* ---- marking ---- */
export function isRight(p, a) {
  if (a == null) return false;
  if (p.t === 'mcq' || p.t === 'multi') return a.length === p.a.length && p.a.every(i => a.includes(i));
  return p.s.every((s, i) => a[i] === s.v);
}
export function isAnswered(p, a) {
  if (a == null) return false;
  if (p.t === 'mcq' || p.t === 'multi') return a.length === p.a.length;
  return p.s.every((_, i) => a[i] != null);
}
export const isStarted = (p, a) => a != null && (p.t === 'mcq' || p.t === 'multi' ? a.length > 0 : a.some(v => v != null));
export const allAnswered = (item, ans) => item.parts.every((p, i) => isAnswered(p, ans?.[i]));
/** Marks for one part. As in the exam, a task in a scenario earns a share of its marks for each right answer, and a short question is all or nothing. */
export function partMarks(p, a, shared) {
  if (isRight(p, a)) return p.m;
  if (!shared || a == null || p.t === 'mcq') return 0;
  return p.s ? p.m * p.s.filter((s, i) => a[i] === s.v).length / p.s.length : p.m * p.a.filter(i => a.includes(i)).length / p.a.length;
}
export const marksFor = (item, ans) => item.parts.reduce((n, p, i) => n + partMarks(p, ans?.[i], isScenario(item)), 0);

/* ---- recording ---- */
export function record(S, item, ans, { src = 'p', ms = 0, now = Date.now(), guess = false } = {}) {
  const prev = S.q[item.id] ? { ...S.q[item.id] } : null;
  const marks = marksFor(item, ans);
  put(S, item, ans, prev, { src, now, guess });
  const d = (S.days[dayKey(now)] ||= { n: 0, m: 0, x: 0, ms: 0 });
  if (src !== 'm' || item.parts.some((p, i) => isStarted(p, ans?.[i]))) { d.n++; d.x += item.m; } // a question left blank in a mock was not answered
  d.m += marks; d.ms += Math.max(0, ms);
  return { prev, marks, max: item.m, now };
}
function put(S, item, ans, prev, { src, now, guess }) {
  let all = true;
  item.parts.forEach((p, i) => {
    const ok = isRight(p, ans?.[i]);
    if (!ok) all = false;
    if (src === 'm' && !isStarted(p, ans?.[i])) return; // left blank in a mock: a question to go over, but it says nothing about the topic
    S.ev.push([now, item.id, i, ok ? 1 : 0, ok && guess ? 1 : 0, src]);
  });
  S.q[item.id] = next(prev, all, guess, now);
}
/** The record for one question after another try at it. */
function next(prev, all, guess, now) {
  const q = prev ? { ...prev } : { n: 0, c: 0 }, sure = all && !guess;
  q.b = sure ? (q.n ? Math.min((q.b || 0) + 1, 5) : 3) : 0;
  q.n++; if (all) q.c++;
  q.l = now; q.r = all ? 1 : 0;
  q.d = midnight(now, GAPS[q.b]);
  if (guess && all) q.g = 1; else delete q.g;
  if (!sure) q.w = 1; else delete q.w;
  return q;
}
/** The student says a right answer was a guess, or takes that back: correct what was recorded for it. */
export function setGuess(S, item, rec, guess) {
  for (const e of S.ev) if (e[1] === item.id && e[0] === rec.now) e[4] = e[3] && guess ? 1 : 0;
  memo.n = -1;
  const q = S.q[item.id];
  if (q?.l === rec.now) { const now = S.q[item.id] = next(rec.prev, !!q.r, guess, rec.now); if (q.f) now.f = 1; else delete now.f; } // unless it has been answered again since
}
export function toggleFlag(S, id) {
  const q = (S.q[id] ||= { n: 0, c: 0 });
  if (q.f) delete q.f; else q.f = 1;
  if (!q.n && !q.f) delete S.q[id];
  return !!S.q[id]?.f;
}

/* ---- what the student knows ---- */
const K = 1.5, FADE = .8, LEARN = .03, AGAIN = .25; // AGAIN: how much an answer to a question seen before counts towards the estimated mark, since the exam's questions will be new
let memo = { ev: null, n: -1, rev: -1 };
export function outcomes(S) {
  if (memo.ev === S.ev && memo.n === S.ev.length && memo.rev === S.rev) return memo.v;
  const v = new Map(bank.los.map(l => [l.id, { id: l.id, n: 0, right: 0, s: 0, w: 0, es: 0, ew: 0, last: 0, lastOk: 0, state: 'none', run: [], seen: new Set() }]));
  let got = 1.8, met = 6; // right on the first try at a point: a guess (.3) to begin with, then the student's own record
  // Recent answers count most. Every explanation read adds a little.
  const strength = o => Math.min(1, (o.s + got / met * K) / (o.w + K) + LEARN * o.w);
  for (const [t, id, part, ok, guess] of S.ev) {
    const o = v.get(bank.byId.get(id)?.parts[part]?.lo);
    if (!o) continue;
    const key = id + '/' + part, again = o.seen.has(key), weight = again ? .5 : 1, fair = again ? AGAIN : 1;
    if (!o.n) { got += ok; met++; }
    o.seen.add(key);
    o.s = o.s * FADE + weight * (ok ? (guess ? .4 : 1) : 0);
    o.w = o.w * FADE + weight;
    o.es = o.es * FADE + fair * ok; // a lucky guess counts in full here, as it would in the exam
    o.ew = o.ew * FADE + fair;
    o.n++; o.right += ok; o.last = t; o.lastOk = ok; o.run = [...o.run, ok].slice(-5);
    const m = strength(o); // a label comes off later than it goes on, so it doesn't flicker
    o.state = o.n >= 4 && m >= (o.state === 'strong' ? .75 : .85) ? 'strong' : o.n >= 2 && m < (o.state === 'weak' ? .6 : .5) ? 'weak' : 'mid';
  }
  for (const o of v.values()) {
    o.mastery = strength(o);
    o.chance = (o.es + got / met * K) / (o.ew + K); // of a mark on a new question
    o.secure = o.n ? Math.min(1, Math.max(0, (o.mastery - .5) / .35)) * Math.min(1, o.n / 4) : 0; // 1 once a topic is strong, 0 while it is weak
  }
  memo = { ev: S.ev, n: S.ev.length, rev: S.rev, v };
  return v;
}
export const STATE = { none: 'Not started', begun: 'Just started', weak: 'Weak', mid: 'Getting there', strong: 'Strong' };
/** The label a topic carries. One or two answers are too few to say more than that it has been started. */
export const label = o => (o.state === 'mid' && o.n < 3 ? 'begun' : o.state);
export const met = S => [...outcomes(S).values()].filter(o => o.n).length;
/** Questions answered so far. A scenario counts as one. */
export const answered = S => Object.values(S.days).reduce((n, d) => n + d.n, 0);

/** 0 to 1: how much of the whole syllabus is secure. */
export function secure(S, area) {
  const a = [...outcomes(S).values()].filter(o => !area || o.id[0] === area);
  return a.reduce((n, o) => n + o.secure, 0) / (a.length || 1);
}
/** Estimated mark if the exam were today, or null until there is enough to go on. */
export function estimate(S) {
  if (answered(S) < ENOUGH) return null;
  const read = s => { const v = outcomes(s); return AREAS.reduce((n, a) => { const los = bank.area.get(a.id).los; return n + SHARE[a.id] * los.reduce((k, l) => k + v.get(l.id).chance, 0) / los.length; }, 0); };
  // Mocks are the nearest thing to the exam: move towards them by how far off this figure was before each one. The first counts for two
  // fifths, two for nearly three. Practice flatters, because the key rules are often read just before the questions.
  const sat = S.mocks.filter((m, i) => m.k !== 'short' && S.mocks.findIndex(x => x.k === m.k) === i);
  const miss = sat.reduce((n, m) => n + scoreMock(m).pct / 100 - read({ ...S, ev: S.ev.filter(e => e[0] < m.t) }), 0);
  return Math.round(Math.min(1, read(S) + miss / (sat.length + 1.5)) * 100);
}
/** The estimate is rough until about half the topics have been started. */
export const rough = S => met(S) * 2 < bank.los.length;
/** Topics whose only answer so far is wrong: too soon to call them weak. */
export const missedFirst = S => [...outcomes(S).values()].filter(o => o.n === 1 && !o.right).length;
/** Weakest topics first. It takes two answers to call a topic weak. */
export const weakest = (S, count = 3) => [...outcomes(S).values()].filter(o => o.n >= 2 && o.right < o.n && o.mastery < .7).sort((a, b) => a.mastery - b.mastery || a.n - b.n).slice(0, count);
export function streak(S, now = Date.now()) {
  let n = 0, i = S.days[dayKey(now)]?.n ? 0 : 1;
  while (S.days[dayKey(midnight(now, -i))]?.n) { n++; i++; }
  return n;
}
export const GOALS = [20, 30, 40, 60];
/** At this daily goal, will every practice question have been seen before the exam? Null with no date to aim at. */
export function outlook(S, now = Date.now()) {
  const togo = daysTo(S.set.exam, now);
  if (togo == null || togo < 1) return null;
  const left = Math.max(1, togo - MOCKS.filter(k => !mockDone(S, k)).length); // a day for each mock still to sit
  const pool = open(S), unseen = pool.filter(x => !S.q[x.id]?.n).length, tried = Object.values(S.q).filter(q => q.n), answers = tried.reduce((n, q) => n + q.n, 0);
  // Part of every day goes on reviews. Use the student's own mix once there is one.
  const share = answers >= 100 ? Math.min(NEW_SHARE, Math.max(.4, tried.length / answers)) : NEW_SHARE;
  const days = goal => Math.ceil(unseen / (goal * share)), need = days(S.set.goal);
  return { unseen, total: pool.length, ready: need <= left ? midnight(now, need) : 0, reach: Math.min(pool.length, Math.round((pool.length - unseen + left * S.set.goal * share) / 10) * 10), better: GOALS.find(g => g > S.set.goal && days(g) <= left) || 0 };
}
const NEW_SHARE = .72; // what is left for new questions over a few weeks, tried out on made-up students
const MOCK_DAYS = [13, 9, 5, 2]; // days before the exam
/** The best day for each mock still to sit, as { k, t, due }. With less time left they are spread over what there is, no more than one a day. */
export function mockDates(S, now = Date.now()) {
  const togo = daysTo(S.set.exam, now), left = MOCKS.filter(k => !mockDone(S, k)), today = S.mocks.some(m => m.k !== 'short' && dayKey(m.t) === dayKey(now));
  const ideal = MOCK_DAYS.slice(-left.length), from = Math.min(ideal[0], (togo ?? 0) - (today ? 1 : 0));
  if (!left.length || from < 1) return [];
  const to = Math.max(1, Math.min(2, from - left.length + 1)), days = from === ideal[0] ? ideal : left.map((_, i) => Math.round(from - i * (from - to) / Math.max(1, left.length - 1)));
  return [...new Set(days)].map((d, i) => ({ k: left[i], t: midnight(now, togo - d), due: d === togo }));
}
export const snapshot = S => { const e = estimate(S); if (e != null) S.est[dayKey()] = e; };

/* ---- choosing questions ---- */
export const mockDone = (S, k) => S.mocks.some(m => m.k === k);
/** Mock questions stay out of practice until that mock has been sat. */
export const open = S => bank.items.filter(x => !x.mock || mockDone(S, x.mock));
export const isDue = (q, now = Date.now()) => !!q?.n && q.d <= now;
/** Will the mistakes waiting now fit into the daily sessions left before the exam? */
export const fits = (S, now = Date.now()) => mistakes(S).length <= (daysTo(S.set.exam, now) - 1) * S.set.goal / 2;
export const mistakes = S => open(S).filter(x => S.q[x.id]?.w);
export const flagged = S => bank.items.filter(x => S.q[x.id]?.f && (!x.mock || mockDone(S, x.mock)));
export const isScenario = x => !!x.text;

export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function shuffled(a, seed) {
  let h = hash(String(seed)); const r = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
/** Order in which a part's options are shown. Stable for one seed, so a resumed question looks the same. */
export const optionOrder = (item, i, seed) => { const n = item.parts[i].o?.length || 0, a = [...Array(n).keys()]; return item.parts[i].f ? a : shuffled(a, `${seed}/${item.id}/${i}`); };

const level = x => x.d * 2 + x.m + (x.exam ? .5 : 0); // simplest first
/** Unseen questions on one topic, simplest first. The third one a student meets is in the exam's own style. */
function inTurn(S, lo, xs, met = 0) {
  const seen = bank.byLo.get(lo).filter(x => !isScenario(x) && S.q[x.id]?.n), one = xs.find(x => x.exam), rest = xs.filter(x => x !== one);
  if (!one || seen.some(x => x.exam)) return xs;
  rest.splice(Math.max(0, 2 - seen.length - met), 0, one);
  return rest;
}
/** How much of a scenario is on topics the student has not started. */
const unmet = (x, v) => x.los.filter(l => !v.get(l).n).length / x.los.length;
/** Order for a session. First looks at a topic stay together and follow the syllabus, everything else is mixed in between, scenarios come last. */
function arrange(S, xs, seed) {
  const v = outcomes(S), first = new Map(), rest = [];
  for (const x of xs) if (!isScenario(x)) { const l = x.los[0]; if (v.get(l).n || S.q[x.id]?.n) rest.push([x]); else first.set(l, [...(first.get(l) || []), x]); }
  const looks = bank.los.filter(l => first.has(l.id)).map(l => inTurn(S, l.id, first.get(l.id).sort((a, b) => level(a) - level(b)))), others = shuffled(rest, seed + 'b');
  const turns = shuffled([...looks.map(() => looks), ...others.map(() => others)], seed + 'c');
  return [...turns.flatMap(from => from.shift()), ...xs.filter(isScenario)].map(x => x.id);
}

export function choose(S, o, now = Date.now()) {
  const seed = o.seed ?? now, v = outcomes(S);
  let pool = open(S);
  if (o.area) pool = pool.filter(x => x.area === o.area);
  if (o.lo) pool = pool.filter(x => x.los.includes(o.lo) && (!isScenario(x) || x.los.every(l => l === o.lo || v.get(l).n))); // no scenario on rules they haven't met
  if (o.type === '1' || o.type === '2') pool = pool.filter(x => !isScenario(x) && x.m === +o.type);
  if (o.type === 'short') pool = pool.filter(x => !isScenario(x));
  if (o.type === 'scenario') pool = pool.filter(isScenario);
  if (o.type === 'sum') pool = pool.filter(x => x.parts.some(p => p.sum));
  if (o.source === 'missed') pool = pool.filter(x => S.q[x.id]?.w);
  if (o.source === 'flagged') pool = pool.filter(x => S.q[x.id]?.f);
  if (o.source === 'new') pool = pool.filter(x => !S.q[x.id]?.n);
  // Unseen questions first: topics in turn from the least practised, simplest question first. Then mistakes, then what is due.
  const mixed = shuffled(pool, seed).sort((a, b) => level(a) - level(b)), nth = new Map();
  for (const l of new Set(mixed.map(x => x.los[0]))) inTurn(S, l, mixed.filter(x => x.los[0] === l && !isScenario(x) && !S.q[x.id]?.n)).forEach((x, i) => nth.set(x, i));
  const rank = x => { const q = S.q[x.id]; return q?.n ? (q.w ? 2 : isDue(q, now) ? 3 : 4 + (q.l || 0) / 1e14) : isScenario(x) ? .5 + unmet(x, v) : (v.get(x.los[0]).n + nth.get(x)) / 1e3; };
  const picked = mixed.map(x => [rank(x), x]).sort((a, b) => a[0] - b[0]).slice(0, o.n || 10).map(x => x[1]);
  return arrange(S, picked, seed);
}
export const poolSize = (S, o) => choose(S, { ...o, n: 1e6 }).length;

/** The daily session: weak spots, what is due, then new ground. */
export function smart(S, n = 20, now = Date.now(), seed = now) {
  const all = open(S), mixed = shuffled(all, seed), single = mixed.filter(x => !isScenario(x)).sort((a, b) => level(a) - level(b)), v = outcomes(S);
  const out = new Map(), count = { review: 0, weak: 0, fresh: 0 }, togo = daysTo(S.set.exam, now), close = togo != null && togo >= 0 && togo <= CLOSE;
  const take = (x, why) => { if (out.size < n && x && !out.has(x.id)) { out.set(x.id, why); count[why]++; } };
  const unseen = lo => inTurn(S, lo, single.filter(x => x.los[0] === lo && !S.q[x.id]?.n && !out.has(x.id)), [...out.keys()].filter(id => bank.byId.get(id).los[0] === lo && !S.q[id]?.n).length);

  // Weak spots: unseen questions, one on each of the three weakest topics, then on those where another answer should help most.
  const worst = weakest(S, 3), help = o => (1 - o.mastery) / Math.sqrt(Math.min(o.n, 8)), pick = (o, k) => unseen(o.id).slice(0, k).forEach(x => { if (count.weak < Math.ceil(n * .3)) take(x, 'weak'); });
  worst.forEach(o => pick(o, 1));
  weakest(S, 88).sort((a, b) => help(b) - help(a)).slice(0, 8).forEach(o => pick(o, 2));

  // Reviews: what is due, longest wait first. A topic among the three worst with nothing unseen left always gets one.
  const late = (a, b) => (S.q[b.id].w || 0) - (S.q[a.id].w || 0) || S.q[a.id].d - S.q[b.id].d, soon = close ? midnight(now, togo > 5 ? -1 : 0) : 0, due = single.filter(x => isDue(S.q[x.id], now) || (S.q[x.id]?.w && S.q[x.id].l < soon)).sort(late);
  const old = worst.filter(o => ![...out.keys()].some(id => bank.byId.get(id).los[0] === o.id)).map(o => single.filter(x => x.los[0] === o.id && S.q[x.id]?.l < midnight(now)).sort(late)[0]);
  old.forEach(x => x && take(x, 'weak'));
  const missed = due.filter(x => S.q[x.id].w).length, share = close ? Math.min(.5, REPEAT[0] + missed / 40) : Math.min(REPEAT[1], REPEAT[0] + missed / 200);
  due.filter(x => !out.has(x.id)).slice(0, Math.ceil(n * share) - old.filter(Boolean).length).forEach(x => take(x, 'review'));

  // One scenario once an area has had some practice.
  if (n >= 10) {
    const ready = AREAS.map(a => a.id).filter(a => [...v.values()].filter(o => o.id[0] === a).reduce((k, o) => k + o.n, 0) >= 10);
    const pool = mixed.filter(x => isScenario(x) && ready.includes(x.area)), fresh = pool.filter(x => !S.q[x.id]?.n).sort((a, b) => unmet(a, v) - unmet(b, v));
    // One from what they are studying now if there is one, then any unseen one, then the one missed longest ago.
    const x = fresh.find(x => S.set.focus.includes(x.area)) || fresh[0] || pool.filter(x => S.q[x.id].w).sort((a, b) => S.q[a.id].l - S.q[b.id].l)[0];
    if (x) take(x, S.q[x.id]?.n ? 'review' : 'fresh');
  }

  // New ground. Topics not met yet come in syllabus order, a pair of questions each if there is time for that.
  const gap = lo => !v.get(lo).n;
  const pair = togo == null || bank.los.filter(l => gap(l.id)).length * 2 < togo / 2 * S.set.goal * .6 ? 2 : 1;
  const meet = (los, upto) => { for (const l of los) if (gap(l.id)) for (const x of unseen(l.id).slice(0, pair)) if (out.size < upto) take(x, 'fresh'); };
  // After that the least practised first, one question each, areas in turn by what has been seen of them so far.
  const ground = (los, upto) => {
    const queues = AREAS.map(a => ({ share: SHARE[a.id], given: bank.area.get(a.id).items.filter(x => S.q[x.id]?.n || out.has(x.id)).length, los: los.filter(l => l.id[0] === a.id).map((l, i) => [v.get(l.id).n * 100 + i, l.id]).sort((x, y) => x[0] - y[0]).map(x => x[1]) }));
    while (out.size < upto) {
      const q = queues.filter(x => x.los.length).sort((a, b) => a.given / a.share - b.given / b.share)[0];
      if (!q) break;
      const lo = q.los.shift(), xs = unseen(lo);
      take(xs[0], 'fresh');
      if (xs.length > 1) q.los.push(lo);
      q.given += xs.length ? 1 : .01;
    }
  };
  const mine = bank.los.filter(l => S.set.focus.includes(l.id[0]));
  if (mine.length) { // most of it from what they are studying now, the rest keeps topics they have started elsewhere going
    const others = bank.los.filter(l => !mine.includes(l) && !gap(l.id)), upto = others.length ? out.size + Math.ceil((n - out.size) * .6) : n;
    meet(mine, upto); ground(mine, upto); ground(others, n);
  }
  meet(bank.los, n); ground(bank.los, n);
  due.forEach(x => take(x, 'review'));
  [...single].sort((a, b) => (S.q[a.id]?.l || 0) - (S.q[b.id]?.l || 0)).forEach(x => take(x, S.q[x.id]?.n ? 'review' : 'fresh'));

  const ids = arrange(S, [...out.keys()].map(id => bank.byId.get(id)), seed);
  return { ids, count, minutes: minutes(S, ids) };
}
/** Likely length of a practice session: the student's own pace once there is one, plus time to read the answers and, for a topic not met yet, its key rules. */
export function minutes(S, ids) {
  const d = Object.values(S.days), marks = d.reduce((n, x) => n + x.x, 0), mine = marks >= 60 ? d.reduce((n, x) => n + x.ms, 0) / 6e4 / marks : .8;
  const pace = Math.min(1.6, Math.max(.35, mine));
  const v = outcomes(S), fresh = new Set(ids.flatMap(id => bank.byId.get(id).los).filter(l => !v.get(l).n)).size;
  return Math.max(1, Math.round(ids.reduce((n, id) => n + bank.byId.get(id).m * pace + .3, fresh)));
}

/* ---- mocks ---- */
export const MOCKS = [1, 2, 3, 4];
export const SHORT = { one: 6, two: 6, scenes: 1 };
export function mockIds(S, k, seed) {
  if (k !== 'short') {
    const xs = bank.items.filter(x => x.mock === k);
    // As in the exam: Section A in mixed order, then the Section B scenarios.
    return [...shuffled(xs.filter(x => !isScenario(x)), 'mock' + k), ...shuffled(xs.filter(isScenario), 'mock' + k)].map(x => x.id);
  }
  const pool = shuffled(open(S), seed).map(x => [S.q[x.id]?.n || 0, x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const used = {};
  const pick = (xs, n) => { // spread over areas
    const out = [];
    while (out.length < n && xs.length) { const x = [...xs].sort((a, b) => ((used[a.area] || 0) + .5) / SHARE[a.area] - ((used[b.area] || 0) + .5) / SHARE[b.area])[0]; out.push(x); used[x.area] = (used[x.area] || 0) + 1; xs = xs.filter(y => y !== x); }
    return out;
  };
  const a = pool.filter(x => !isScenario(x));
  return [...shuffled([...pick(a.filter(x => x.m === 1), SHORT.one), ...pick(a.filter(x => x.m === 2), SHORT.two)], seed), ...pool.filter(isScenario).slice(0, SHORT.scenes)].map(x => x.id);
}
export const mockMarks = ids => ids.reduce((n, id) => n + bank.byId.get(id).m, 0);
export const mockSeconds = ids => Math.round(mockMarks(ids) * MINUTES_PER_MARK) * 60;

/** Marks for each question of a paper, as [got, out of]. Kept with the result, so later corrections to a question don't change it. */
export const markPaper = m => Object.fromEntries(m.ids.map(id => bank.byId.get(id)).filter(Boolean).map(x => [x.id, [marksFor(x, m.ans[x.id]), x.m]]));
export function scoreMock(m) {
  const by = {}, r = { marks: 0, max: 0, a: [0, 0], b: [0, 0], right: 0, by };
  for (const [id, [got, max]] of Object.entries(m.got || markPaper(m))) {
    r.marks += got; r.max += max;
    const scene = id[0] === 'S', sec = scene ? r.b : r.a; sec[0] += got; sec[1] += max;
    if (got === max) r.right++;
    const k = (by[scene ? id[2] : id[0]] ||= [0, 0]); k[0] += got; k[1] += max;
  }
  r.pct = r.max ? Math.round(r.marks / r.max * 100) : 0;
  return r;
}

/* ---- when the question bank changes ---- */
/** Changes whenever a question's options or answers do, so an old answer isn't shown against new options. */
export const sig = x => hash(JSON.stringify(x.parts.map(p => [p.o, p.a, p.s])));
/** Fit work in progress to the questions there are now. Returns how many mock answers have to be given again. */
export function refit(S) {
  const has = id => bank.byId.has(id), c = S.cur, m = S.mock;
  let redo = 0;
  if (c) {
    const keep = c.ids.map(has), at = c.ids[c.i];
    c.res = c.res.filter((_, i) => keep[i]);
    c.i = keep.slice(0, c.i).filter(Boolean).length;
    c.ids = c.ids.filter(has);
    const x = bank.byId.get(c.ids[c.i]);
    if (!x || x.id !== at || (c.sig && c.sig !== sig(x))) { c.ans = []; c.shown = false; c.t = 0; c.sig = x && sig(x); if (x?.id === at) c.res.length = Math.min(c.res.length, c.i); }
  }
  if (m) {
    const at = m.ids[m.i];
    m.ids = m.ids.filter(has);
    m.i = Math.max(0, m.ids.indexOf(at));
    for (const id of Object.keys(m.ans)) if (!has(id) || (m.sig?.[id] && m.sig[id] !== sig(bank.byId.get(id)))) { delete m.ans[id]; redo++; }
    m.sig = Object.fromEntries(m.ids.map(id => [id, sig(bank.byId.get(id))]));
    if (!m.ids.length) S.mock = null;
  }
  return redo;
}

/* ---- flashcards ---- */
const CARD_GAPS = [0, 1, 3, 7, 14, 30];
export const cardPool = o => bank.cards.filter(c => (!o.kind || c.kind === o.kind) && (!o.area || c.lo[0] === o.area) && (!o.lo || c.lo === o.lo));
export const cardsDue = (S, o = {}, now = Date.now()) => cardPool(o).filter(c => S.cards[c.id] && S.cards[c.id].d <= now);
export function chooseCards(S, o, n = 15, now = Date.now()) {
  const pool = cardPool(o), due = pool.filter(c => S.cards[c.id]?.d <= now), fresh = pool.filter(c => !S.cards[c.id]);
  // New cards first from topics already practised, so names have something to attach to.
  const v = outcomes(S), known = shuffled(fresh, now).sort((a, b) => (v.get(b.lo).n > 0) - (v.get(a.lo).n > 0));
  const rest = pool.filter(c => S.cards[c.id]?.d > now).sort((a, b) => S.cards[a.id].d - S.cards[b.id].d);
  return shuffled([...shuffled(due, now), ...known, ...rest].slice(0, n), now).map(c => c.id);
}
export function gradeCard(S, id, knew, now = Date.now()) {
  const b = knew ? Math.min((S.cards[id]?.b || 0) + 1, 5) : 0;
  S.cards[id] = { b, d: knew ? midnight(now, CARD_GAPS[b]) : now };
}
