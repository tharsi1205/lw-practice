// A practice session: one question at a time, checked straight away, then the results.
import { bank } from './bank.js';
import { S, save, flush, storageBroken } from './store.js';
import * as M from './model.js';
import { $, esc, icon, tape, toast, ask, sheet, closeSheet, sign, plural, when, topbar, glideBy, say, hush } from './ui.js';
import { itemHTML, answerTap, showFacts, marksText } from './question.js';
import { goalBlock, stateTag, flagButton, setFlag } from './parts.js';
import { go, act, render, turn, here } from './router.js';

/** Start a session from a list of question ids. again: what to choose from if the student wants more of the same. */
export async function begin(ids, title, again = null) {
  ids = ids.filter(id => bank.byId.has(id));
  if (!ids.length) return toast('No questions match that yet.');
  if (S.cur?.res.length) {
    const from = location.hash;
    if (!await ask({ title: 'Start a new session?', text: `You’re part-way through “${S.cur.title}”. The answers you’ve given are already saved.`, yes: 'Start new', no: 'Keep the old one' })) return location.hash === from ? go('play', here.name === 'done') : undefined;
    finish(false);
  }
  S.cur = { title, again, ids, i: 0, seed: Date.now().toString(36), started: Date.now(), before: labels(ids), sec: M.secure(S), res: [], ans: [], shown: false, t: 0 };
  arrive();
  save();
  go('play', here.name === 'done');
}
/** What each topic in the session was called before it. */
const labels = ids => { const v = M.outcomes(S), r = {}; for (const id of ids) for (const l of bank.byId.get(id).los) r[l] = [M.label(v.get(l)), v.get(l).n]; return r; };

/* ---- the daily session ---- */
export const sessionSize = () => S.set.size20 || 20;
let plan = null, planFor = '';
/** The next daily session: a full one to begin with, then just enough to reach the goal. */
export function dailyPlan() {
  const day = S.days[M.dayKey()]?.n || 0, togo = S.set.goal - day, n = day && togo > 0 ? Math.max(5, Math.min(sessionSize(), togo)) : sessionSize();
  const key = [S.ev.length, n, S.set.focus, S.mocks.length, S.set.exam, M.dayKey()].join('/');
  if (planFor !== key) { plan = M.smart(S, n); planFor = key; }
  return plan;
}
/** Four questions on each of these topics, unseen ones first. */
export const drill = (los, title, again) => begin(M.shuffled([...new Set(los.flatMap(lo => M.choose(S, { lo, type: 'short', n: 4 })))], Date.now()), title, again);
/** Ways to start a session that more than one screen offers. */
export const starters = {
  start: () => { const { ids } = dailyPlan(); planFor = ''; begin(ids, 'Daily session', { kind: 'smart' }); },
  weak: () => drill(M.weakest(S, 3).map(o => o.id), 'Weakest topics', { kind: 'weak' }),
  mistakes: () => begin(M.choose(S, { source: 'missed', n: 20 }), 'Mistakes', { source: 'missed', n: 20 }),
  flags: () => begin(M.choose(S, { source: 'flagged', n: 20 }), 'Flagged questions'),
  scenes: () => begin(M.choose(S, { type: 'scenario', n: 2 }), 'Scenarios', { type: 'scenario', n: 2 }),
};
const more = s => (s.again?.kind === 'smart' ? starters.start() : s.again?.kind === 'weak' ? starters.weak() : begin(M.choose(S, s.again), s.title, s.again));

/* ---- one question ---- */
let clockStart = 0;
const item = () => bank.byId.get(S.cur.ids[S.cur.i]);
/** A new question: nothing chosen, clock at zero. */
function arrive() { const c = S.cur, x = item(); c.ans = []; c.shown = false; c.t = 0; c.sig = x && M.sig(x); clockStart = Date.now(); }
/** Add the time since the last count to this question. A long gap means the phone was put down, so it is capped. */
function lap() { const now = Date.now(); S.cur.t = Math.min(S.cur.t + Math.max(0, now - clockStart), Math.max(3e5, item().m * 18e4)); clockStart = now; }
const answering = () => here.name === 'play' && S.cur && !S.cur.shown && item();

export function play() {
  const c = S.cur;
  if (c && !item()) finish(false); // the last questions were removed in an update
  if (!S.cur) return { redirect: S.sessions.length ? 'done' : 'today' };
  const x = item(), scene = M.isScenario(x), at = `${c.i + 1} of ${c.ids.length}`;
  const last = c.res.slice(0, c.i).findLastIndex(Boolean); // the question before this one
  const topics = x.los.map(l => bank.lo.get(l)), o = !c.shown && x.los.length === 1 && M.outcomes(S).get(x.los[0]);
  // Before the first question on a new topic, and before the first in this session on a weak one, offer the rules. More questions don't teach a rule that isn't known.
  const rules = !o ? '' : !o.n ? '<b>New topic.</b> Read its key rules' : M.label(o) === 'weak' && c.ids.findIndex(id => bank.byId.get(id)?.los.includes(o.id)) === c.i ? '<b>You find this topic hard.</b> Read its key rules first' : '';
  clockStart = Date.now();
  return {
    full: true, title: `Question ${at}`, cls: c.shown ? 'marked' : '',
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="leave" aria-label="Leave session">${icon('close')}</button>${run(c)}<span class="count" aria-hidden="true">${at}</span>${scene ? `<button class="iconbtn" data-act="facts" aria-label="Show the facts">${icon('facts')}</button>` : ''}${flagButton(S.q[x.id]?.f)}</div></div>`,
    html: `<article class="q pad"><h1 class="sr">Question ${at}</h1>
<p class="meta"><span>${scene ? 'Scenario, ' : ''}${marksText(x.m)}</span>${c.shown ? `<span>${topics.map(l => esc(l.title)).join(', ')}</span>` : ''}</p>
${rules && `<button class="newtopic" data-act="notes" data-lo="${o.id}">${icon('book')}<span>${rules}</span>${icon('next')}</button>`}
<div id="item">${itemHTML(x, { ans: c.ans, seed: c.seed, show: c.shown, live: true })}</div>
<div class="tail">${last < 0 ? '' : `<button class="quiet" data-act="go" data-to="look-now-${last}">Back to question ${last + 1}</button>`}<button class="quiet" data-act="query" ${c.shown ? '' : 'hidden'}>Something wrong with this question?</button></div>
</article>`,
    dock: bar(), dockCls: c.shown ? outcome(x, c.res[c.i]).cls : '',
    mount: () => { if (!c.shown) hush(900); }, // a late second tap must not press “Don’t know”
    unmount: () => { if (S.cur === c && !c.shown && item() === x && !document.hidden) { lap(); save(); } },
  };
}
/** The session so far: one bead for each question, coloured by how it went. Long sessions get a plain bar. */
const run = c => (c.ids.length > 30 ? tape((c.i + (c.shown ? 1 : 0)) / c.ids.length, '', c.i / c.ids.length)
  : `<span class="run" aria-hidden="true">${c.ids.map((_, i) => { const r = c.res[i]; return `<i class="${r ? (r.ok ? 'yes' : 'no') : ''}${i === c.i ? ' at' : ''}"></i>`; }).join('')}</span>`);
/** How an answer went, in a few words for the bar at the bottom. */
function outcome(x, r) {
  if (x.parts.length > 1) return { cls: r.ok ? 'good' : r.marks ? '' : 'bad', mark: r.ok ? 'tick' : '', head: `${r.marks} of ${r.max} marks`, note: '' };
  if (r.ok) return { cls: 'good', mark: 'tick', head: 'Correct', cheer: ' 👏', note: '' };
  const p = x.parts[0], a = r.ans[0];
  if (!M.isStarted(p, a)) return { cls: '', mark: '', head: 'Here’s the answer', note: '' };
  const all = p.s ? p.s.length : p.a.length, got = p.s ? p.s.filter((s, i) => a[i] === s.v).length : p.a.filter(k => a.includes(k)).length;
  return { cls: 'bad', mark: 'cross', head: 'Not this time', note: all > 1 ? `${got} of ${all}. You need ${all === 2 ? 'both' : `all ${all}`}.` : '' };
}
function bar() {
  const c = S.cur, x = item();
  if (!c.shown) {
    const ready = M.allAnswered(x, c.ans), some = x.parts.some((p, i) => M.isStarted(p, c.ans[i]));
    return `${ready ? '' : `<button class="btn soft" data-act="dunno">Don’t know</button>`}<button class="btn" data-act="check" ${ready ? '' : 'disabled'}>${x.parts.length > 1 ? 'Check answers' : 'Check answer'}</button>`;
  }
  const r = c.res[c.i], last = c.i === c.ids.length - 1, v = outcome(x, r);
  return `<p class="said">${v.mark ? icon(v.mark) : ''}<b>${v.head}${v.cheer ? `<span aria-hidden="true">${v.cheer}</span>` : ''}</b>${v.note ? `<span>${v.note}</span>` : ''}</p>${r.ok ? `<button class="btn soft" data-act="guess" aria-pressed="${!!r.guess}">I guessed</button>` : ''}<button class="btn" data-act="next">${last ? 'See results' : 'Next question'}</button>`;
}
const setBar = () => { $('#bar').innerHTML = bar(); };

function check() {
  const c = S.cur, x = item();
  if (c.shown) return;
  lap();
  const rec = M.record(S, x, c.ans, { ms: c.t });
  c.res[c.i] = { id: x.id, marks: rec.marks, max: rec.max, ok: rec.marks === rec.max, ms: c.t, ans: structuredClone(c.ans), sig: c.sig, rec: { prev: rec.prev, now: rec.now } };
  c.shown = true;
  M.snapshot(S);
  save();
  render({ keep: true });
  $('[data-fb]')?.focus({ preventScroll: true });
  settle();
}
/** After marking, scroll just far enough to read the explanation without losing sight of the answer. */
function settle() {
  const top = $('.qtop').getBoundingClientRect().bottom, dock = $('.bar').getBoundingClientRect().top, at = s => $(s).getBoundingClientRect();
  const many = item().parts.length > 1, first = many ? at('#part-0').top : at('.opt.good, .opt.bad, .lines').top;
  const dy = many ? first - top - 8 : Math.min(at('.fb .why').bottom - dock + 18, first - top - 10);
  if (many || dy > 0) glideBy(dy);
}

const tapped = b => answerTap(b, item(), S.cur.ans, S.cur.seed, () => { save(); setBar(); });
act.play = {
  pick: tapped, say: tapped, match: tapped,
  check, dunno: check, // whatever has been answered still counts
  next: () => {
    const c = S.cur;
    c.i++;
    if (c.i >= c.ids.length) return finish(true);
    arrive(); save(); turn();
  },
  guess: b => {
    const c = S.cur, r = c.res[c.i];
    r.guess = !r.guess;
    M.setGuess(S, item(), r.rec, r.guess);
    M.snapshot(S);
    save(); b.setAttribute('aria-pressed', r.guess);
    toast(r.guess ? 'Noted. It’s on your list of mistakes, so it’ll come back.' : 'Counted as known.');
  },
  flag: b => { const on = M.toggleFlag(S, item().id); save(); setFlag(b, on); toast(on ? 'Flagged. Find it under Practise.' : 'Flag removed.'); },
  facts: () => showFacts(item()),
  leave: () => {
    const c = S.cur, begun = item().parts.some((p, i) => M.isStarted(p, c.ans[i]));
    if (!c.shown) lap();
    if (!c.res.length && !begun) S.cur = null;
    save();
    if (!S.cur) return act.all.back({ dataset: { to: 'today' } });
    const d = sheet('Leave this session?', `<p class="muted">${c.res.length ? `You’ve answered ${c.res.length} of ${c.ids.length}. ` : ''}Everything so far is saved.</p><div class="stack gap-t"><button class="btn" data-x="later">Finish it later</button>${c.res.length ? '<button class="btn soft" data-x="end">End it and see results</button>' : ''}<button class="btn soft" data-x="stay">Carry on</button></div>`);
    d.addEventListener('click', e => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; closeSheet(); if (x === 'later') go('today'); if (x === 'end') finish(true); });
  },
  query: () => query(item().id),
};
document.addEventListener('visibilitychange', () => {
  if (!answering()) return;
  if (document.hidden) { lap(); save(); } else clockStart = Date.now();
});

/** Let the student note a problem with a question. */
export function query(id) {
  const old = S.reports.find(r => r.id === id);
  let send = false;
  const d = sheet('Note a problem', `<textarea id="q-note" aria-label="What looks wrong?" aria-describedby="q-why" placeholder="For example: I think the notice period is different">${esc(old?.note || '')}</textarea><p class="muted gap-t" id="q-why">Say what looks wrong. Your notes are kept in Settings, where you can copy them all and paste them into the chat where this app was made.</p>`, { foot: '<button class="btn auto" data-x="save">Save</button>', high: true, onClose: () => {
    // What was typed is kept however the sheet is closed. Save also files a note with no words.
    const note = $('#q-note', d).value.trim();
    if (!send && note === (old?.note || '')) return;
    S.reports = [...S.reports.filter(r => r.id !== id), { id, note, t: Date.now() }];
    save(); if (!storageBroken()) toast('Saved in Settings.');
  } });
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) { send = true; closeSheet(); } });
}

/** Close the session and file its result. */
export function finish(show) {
  const c = S.cur;
  if (!c) return;
  const res = c.res.filter(Boolean);
  if (res.length) {
    S.sessions.push({ t: Date.now(), title: c.title, again: c.again, seed: c.seed, before: c.before, sec: [c.sec ?? null, M.secure(S)], n: res.length, right: res.filter(r => r.ok).length, marks: res.reduce((n, r) => n + r.marks, 0), max: res.reduce((n, r) => n + r.max, 0), ms: res.reduce((n, r) => n + r.ms, 0), res: res.map(({ id, marks, max, ans, guess, sig }) => ({ id, marks, max, ans, guess, sig })) });
    // Full answers are only needed for recent sessions.
    if (S.sessions.length > 40) for (const s of S.sessions.slice(0, -40)) { delete s.res; delete s.before; }
    M.snapshot(S);
  }
  S.cur = null;
  save(); flush();
  if (show) go(res.length ? 'done' : 'today', true);
}

/* ---- results ---- */
const again = r => (r.marks < r.max || r.guess) && bank.byId.has(r.id); // worth another look
const againIn = s => (s.res || []).filter(again);
let every = 0; // the finished session whose questions are all listed, by its time
const RANK = { weak: 0, begun: 1, mid: 2, strong: 3 };
/** fresh: how many of the questions were on topics met for the first time. */
function verdict(s, pct, fresh) {
  if (s.n < 5) return 'Too few questions to compare with the pass mark.';
  if (fresh * 2 >= s.n) return pct < 50 ? 'Most of this was new to you, so a low score is normal.' : 'A good start. New topics begin with their easiest questions, so the exam will feel harder.';
  if (pct < 50) return 'Below the 50% pass mark for now.';
  return pct === 50 ? 'Exactly on the pass mark.' : pct < 60 ? 'Just above the 50% pass mark.' : pct < 80 ? 'Comfortably above the 50% pass mark.' : 'Well above the 50% pass mark.';
}
function pace(s, pct) {
  const each = Math.max(1, Math.round(s.ms / 1000 / s.max)), told = `You took about <b>${plural(each, 'second')} a mark</b>, and the exam allows 72. `;
  return told + (each > 72 ? 'Speed comes with practice, so aim for accuracy first.' : pct < 60 && each < 40 ? 'You have time to spare, so read every option before you choose.' : 'That’s inside exam pace.');
}
/** The latest session's results, or those of an earlier one. */
export function done(at) {
  const si = at == null ? S.sessions.length - 1 : +at, s = S.sessions[si];
  if (!s) return { redirect: 'today' };
  const latest = at == null, pct = Math.round(s.marks / s.max * 100), missed = againIn(s), guessed = missed.filter(r => r.marks === r.max).length;
  const v = M.outcomes(S), before = Object.entries(s.before || {}).map(([l, [from]]) => ({ l: bank.lo.get(l), o: v.get(l), from })).filter(m => m.l && m.o.n);
  const started = before.filter(m => m.from === 'none').length, fresh = (s.res || []).filter(r => bank.byId.get(r.id)?.los.some(l => s.before?.[l]?.[0] === 'none')).length, moves = latest ? before.filter(m => m.from in RANK && M.label(m.o) !== m.from).sort((a, b) => RANK[M.label(b.o)] - RANK[M.label(a.o)]) : [];
  const [was, now] = s.sec || [null, M.secure(S)], up = was == null ? 0 : Math.round(now * 100) - Math.round(was * 100), togo = S.set.goal - (S.days[M.dayKey()]?.n || 0);
  const rows = (list, how = '') => `<div class="rows gap-t">${list.map(r => { const x = bank.byId.get(r.id), ok = r.marks === r.max; return `<button class="row num" data-act="go" data-to="look-${si}-${s.res.indexOf(r)}${how}"><span class="list-n ${!ok ? 'bad' : r.guess ? 'soft' : 'good'}">${icon(!ok ? 'cross' : r.guess ? 'guess' : 'tick')}<span class="sr">${!ok ? (r.marks ? 'Partly right' : 'Wrong') : r.guess ? 'Guessed' : 'Right'}</span></span><span class="t">${esc(x.title || bank.lo.get(x.los[0]).title)}</span><span class="s">${esc(x.title ? bank.lo.get(x.los[0]).title : x.parts[0].q.split('\n')[0])}</span><span class="r">${x.text ? `${r.marks}/${r.max}` : ''}${icon('next')}</span></button>`; }).join('')}</div>`;
  const all = (s.res || []).filter(r => bank.byId.has(r.id)), open = every === s.t, one = missed.length === 1, away = M.daysTo(S.set.exam), it = one ? 'it' : 'them', close = away != null && away >= 0 && away <= M.CLOSE,
    back = close && !M.fits(S) ? `There may be no time for ${it} to come back before your exam, so retry ${it} now.` : `${one ? 'It comes' : 'They come'} back in your daily sessions ${close ? 'before the exam' : 'over the next week or two'}.`, luck = !guessed ? '' : guessed === missed.length ? ` ${one ? 'It’s' : 'They’re'} here because you guessed.` : ` ${guessed === 1 ? 'One is' : `${guessed} are`} here because you guessed.`;
  const next = latest && s.again?.kind === 'smart' && togo > 0 ? `<button class="btn" data-act="more">Do ${dailyPlan().ids.length} more</button>` : '<button class="btn" data-act="back" data-to="today">Done</button>';
  return {
    full: true, title: 'Results',
    top: topbar({ to: 'today', label: 'Close', shut: true, note: latest ? s.title : `${s.title}, ${when(s.t)}`, title: s.title }),
    html: `<section class="score pad"><div class="in"><div class="stat yellow"><h1 class="sr">Results: ${pct}%</h1><p class="num" aria-hidden="true">${pct}<small>%</small></p><p><b>${s.marks} of ${plural(s.max, 'mark')}</b><br>${verdict(s, pct, fresh)}</p></div><div class="stat violet">${sign(now, `${Math.round(now * 100)}% of the syllabus secure`, latest ? was ?? now : now)}<p class="sign-cap"><b>${Math.round(now * 100)}% secure</b>${up > 0 ? `up ${up} in this session` : 'of the syllabus'}</p></div></div></section>
<div class="pad">
${latest ? goalBlock(s.n) : ''}
${latest && (moves.length || started) ? `<section class="block"><h2>What changed</h2>${started ? `<p>You started ${plural(started, 'new topic')}. ${(n => (n ? `${n} of 88 ${n === 1 ? 'is' : 'are'} still to begin.` : 'You’ve now started all 88.'))([...v.values()].filter(o => !o.n).length)}</p>` : ''}${moves.length ? `<div class="rows gap-t">${moves.map(m => `<button class="row" data-act="go" data-to="point-${m.l.id}"><span class="t">${esc(m.l.title)}</span><span class="s">${icon(RANK[M.label(m.o)] > RANK[m.from] ? 'up' : 'fall')}${stateTag(m.o)}</span><span class="r">${icon('next')}</span></button>`).join('')}</div>` : ''}</section>` : ''}
${open ? `<section class="block"><h2 id="list">${all.length === 1 ? 'The question' : `All ${all.length} questions`}</h2>${rows(all, '-all')}</section>`
    : missed.length ? `<section class="block"><h2 id="list">Look at ${one ? 'this' : 'these'} again</h2><p class="muted">${latest ? back : ''}${luck}</p>${rows(missed)}</section>`
      : s.res ? `<section class="block"><h2 id="list">No mistakes</h2><p class="muted">${all.length === 1 ? 'You got it right. It’ll come back later to check it’s stuck.' : 'Every question right. They’ll come back later to check they’ve stuck.'}</p></section>` : ''}
${all.length > missed.length ? `<button class="link" data-act="every">${open ? missed.length ? 'Show only the ones to look at again' : 'Hide the list' : all.length === 1 ? 'See the question' : `See all ${all.length} questions`}</button>` : ''}
${s.n >= 5 ? `<section class="block stat orange"><h2>Pace</h2><p>${pace(s, pct)}</p></section>` : ''}
</div>`,
    dock: `${missed.length ? `<button class="btn soft" data-act="retry">Retry ${one ? 'it' : 'these'} now</button>` : latest && s.again && s.again.kind !== 'smart' ? '<button class="btn soft" data-act="more">Another session</button>' : ''}${next}`,
  };
}
const shown = () => S.sessions[here.args[0] == null ? S.sessions.length - 1 : +here.args[0]];
act.done = {
  retry: () => { const s = shown(); begin(againIn(s).map(r => r.id), 'Mistakes', s.again); },
  more: () => more(shown()),
  every: () => { const t = shown().t; every = every === t ? 0 : t; render({ keep: true }); const h = $('#list'); h.tabIndex = -1; h.focus({ preventScroll: true }); glideBy(h.getBoundingClientRect().top - $('.top').getBoundingClientRect().bottom - 12); },
};

/** A note for when a question has been corrected since it was answered. */
export const changed = (sig, x) => (sig && sig !== M.sig(x) ? '<p class="info">This question has been corrected since you answered it, so your old answer isn’t shown. Your mark hasn’t changed.</p>' : '');
/** One past answer, with its explanation. si: which session, or "now" for the one in progress.
 *  Next goes through the mistakes, or through every question if all is set. */
export function look(si, ri, all) {
  const now = si === 'now', s = now ? S.cur : S.sessions[+si], r = s?.res?.[+ri], x = bank.byId.get(r?.id);
  if (!x) return { redirect: now && s ? 'play' : 'today' };
  const list = (now || all ? s.res.slice(0, now ? s.i : undefined).filter(q => q && bank.byId.has(q.id)) : againIn(s)).map(q => s.res.indexOf(q)), at = list.indexOf(+ri);
  const nxt = list[at + 1], old = changed(r.sig, x), home = now ? 'play' : +si === S.sessions.length - 1 ? 'done' : `done-${si}`, back = now ? `Back to question ${s.i + 1}` : 'Back to results', n = now ? +ri + 1 : at + 1, of = now ? s.ids.length : list.length;
  return {
    full: true, title: `Question ${n}`,
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="${home}" aria-label="${back}">${icon('back')}</button><span class="mid" aria-hidden="true">${n} of ${of}</span>${M.isScenario(x) ? `<button class="iconbtn" data-act="facts" data-id="${x.id}" aria-label="Show the facts">${icon('facts')}</button>` : ''}${flagButton(S.q[x.id]?.f, x.id)}</div></div>`,
    html: `<article class="q pad"><h1 class="sr">Question ${n} of ${of}, already answered</h1><p class="meta"><span>${marksText(x.m)}</span><span>${x.los.map(l => esc(bank.lo.get(l).title)).join(', ')}</span></p>${old}${itemHTML(x, { ans: old ? [] : r.ans || [], seed: s.seed, show: true })}<div class="tail"><button class="quiet" data-act="query" data-id="${x.id}">Something wrong with this question?</button></div></article>`,
    dock: now ? `${at > 0 ? `<button class="btn soft" data-act="next" data-to="look-now-${list[at - 1]}">Question ${list[at - 1] + 1}</button>` : ''}<button class="btn" data-act="back" data-to="play">${back}</button>`
      : `<button class="btn soft" data-act="next" data-to="look-${si}-${list[at - 1]}${all ? '-all' : ''}" ${at > 0 ? '' : 'disabled'} aria-label="Previous question">${icon('back')}</button>${nxt == null ? `<button class="btn" data-act="back" data-to="${home}">Back to results</button>` : `<button class="btn" data-act="next" data-to="look-${si}-${nxt}${all ? '-all' : ''}">Next question</button>`}`,
  };
}
act.look = { next: b => go(b.dataset.to, true) };
