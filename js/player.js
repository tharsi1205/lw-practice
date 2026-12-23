// A practice session: one question at a time, checked straight away.
import { bank } from './bank.js';
import { S, save, flush } from './store.js';
import * as M from './model.js';
import { $, esc, icon, tape, toast, ask, sheet, closeSheet, sign, plural, topbar } from './ui.js';
import { itemHTML, answerTap, showFacts, marksText } from './question.js';
import { go, act, render, say, here } from './router.js';

/** Start a session from a list of question ids. */
export async function begin(ids, title, again = null) {
  ids = ids.filter(id => bank.byId.has(id));
  if (!ids.length) return toast('No questions match that yet.');
  if (S.cur && S.cur.res.length && S.cur.i < S.cur.ids.length) {
    if (!await ask({ title: 'Start a new session?', text: `You’re part-way through “${S.cur.title}”. The answers you’ve given are already saved.`, yes: 'Start new', no: 'Keep the old one' })) return go('play');
    finish(false);
  }
  S.cur = { title, again, ids, i: 0, seed: Date.now().toString(36), started: Date.now(), before: levels(ids), res: [], ans: [], shown: false, t: 0 };
  arrive();
  save();
  go('play');
}
const levels = ids => { const v = M.outcomes(S), r = {}; for (const id of ids) for (const l of bank.byId.get(id).los) r[l] = [v.get(l).state, v.get(l).n]; return r; };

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
  const x = item(), scene = M.isScenario(x);
  const topics = x.los.map(l => bank.lo.get(l)), first = !c.shown && x.los.length === 1 && !M.outcomes(S).get(x.los[0]).n;
  clockStart = Date.now();
  return {
    full: true, title: `Question ${c.i + 1}`, cls: c.shown ? 'marked' : '',
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="leave" aria-label="Close session">${icon('close')}</button>${tape(c.i / c.ids.length, `Question ${c.i + 1} of ${c.ids.length}`)}<span class="count">${c.i + 1} of ${c.ids.length}</span>${scene ? `<button class="iconbtn" data-act="facts" aria-label="Show the facts">${icon('facts')}</button>` : ''}<button class="iconbtn ${S.q[x.id]?.f ? 'on' : ''}" data-act="flag" aria-label="Flag this question" aria-pressed="${!!S.q[x.id]?.f}">${icon('flag')}</button></div></div>`,
    html: `<article class="q pad">
<p class="meta"><span>${scene ? 'Scenario, ' : ''}${marksText(x.m)}</span>${c.shown ? `<span>${topics.map(l => esc(l.title)).join(', ')}</span>` : ''}</p>
${first ? `<button class="newtopic" data-act="notes" data-lo="${x.los[0]}">${icon('book')}<span><b>New topic for you.</b> Read the key rules for “${esc(topics[0].title)}” first, or have a go.</span></button>` : ''}
<div id="item">${itemHTML(x, { ans: c.ans, seed: c.seed, show: c.shown, live: true })}</div>
<div class="tail"><button class="quiet" data-act="query" ${c.shown ? '' : 'hidden'}>Something wrong with this question?</button></div>
</article>`,
    dock: bar(), dockCls: c.shown ? outcome(x, c.res[c.i]).cls : '',
    unmount: () => { if (S.cur === c && !c.shown && item() === x && !document.hidden) { lap(); save(); } },
  };
}
/** How an answer went, in a few words for the bar at the bottom. */
function outcome(x, r) {
  if (x.parts.length > 1) return { cls: r.ok ? 'good' : r.marks ? '' : 'bad', mark: r.ok ? 'tick' : '', head: `${r.marks} of ${r.max} marks`, note: '' };
  if (r.ok) return { cls: 'good', mark: 'tick', head: 'Correct', note: '' };
  const p = x.parts[0], a = r.ans[0];
  if (!M.isStarted(p, a)) return { cls: '', mark: '', head: 'Here’s the answer', note: '' };
  const all = p.s ? p.s.length : p.a.length, got = p.s ? p.s.filter((s, i) => a[i] === s.v).length : p.a.filter(k => a.includes(k)).length;
  return { cls: 'bad', mark: 'cross', head: 'Not this time', note: all > 1 ? `${got} of ${all}. You need ${all === 2 ? 'both' : `all ${all}`}.` : '' };
}
function bar() {
  const c = S.cur, x = item();
  if (!c.shown) {
    const ready = M.allAnswered(x, c.ans), some = x.parts.some((p, i) => M.isStarted(p, c.ans[i]));
    return `${ready ? '' : `<button class="btn soft" data-act="dunno">${some ? 'Don’t know the rest' : 'Don’t know'}</button>`}<button class="btn" data-act="check" ${ready ? '' : 'disabled'}>${x.parts.length > 1 ? 'Check answers' : 'Check answer'}</button>`;
  }
  const r = c.res[c.i], last = c.i === c.ids.length - 1, v = outcome(x, r);
  return `<p class="said">${v.mark ? icon(v.mark) : ''}<b>${v.head}</b>${v.note ? `<span>${v.note}</span>` : ''}</p>${r.ok ? `<button class="btn soft" data-act="guess" aria-pressed="${!!r.guess}">I guessed</button>` : ''}<button class="btn" data-act="next">${last ? 'See results' : 'Next question'}</button>`;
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
  const v = outcome(x, c.res[c.i]);
  say(`${v.head}. ${v.note}`);
  $('[data-fb]')?.focus({ preventScroll: true });
  settle();
}
/** After marking, scroll just far enough to read the explanation without losing sight of the first option. */
function settle() {
  const top = $('.qtop').getBoundingClientRect().bottom, dock = $('.bar').getBoundingClientRect().top, at = s => $(s).getBoundingClientRect();
  const many = item().parts.length > 1, first = many ? at('#part-0').top : at('.opts, .lines').top;
  const dy = many ? first - top - 8 : Math.min($('[data-fb]').getBoundingClientRect().bottom - dock + 14, first - top - 10);
  if (many || dy > 0) window.scrollBy({ top: dy, behavior: 'smooth' });
}

const tapped = b => answerTap(b, item(), S.cur.ans, S.cur.seed, () => { save(); setBar(); });
act.play = {
  pick: tapped, say: tapped, match: tapped,
  check, dunno: check, // whatever has been answered still counts
  next: () => {
    const c = S.cur;
    c.i++;
    if (c.i >= c.ids.length) return finish(true);
    arrive(); save(); render({ how: 'push' }); window.scrollTo(0, 0);
  },
  guess: b => {
    const c = S.cur, r = c.res[c.i];
    r.guess = !r.guess;
    M.setGuess(S, item(), r.rec, r.guess);
    M.snapshot(S);
    save(); b.setAttribute('aria-pressed', r.guess);
    toast(r.guess ? 'Noted. It’s on your list of mistakes, so it’ll come back.' : 'Counted as known.');
  },
  flag: b => { const on = M.toggleFlag(S, item().id); save(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); toast(on ? 'Flagged. Find it under Practise.' : 'Flag removed.'); },
  facts: () => showFacts(item()),
  leave: async () => {
    const c = S.cur, begun = item().parts.some((p, i) => M.isStarted(p, c.ans[i]));
    if (!c.shown) lap();
    if (!c.res.length && !begun) S.cur = null;
    save();
    if (!S.cur) return go('today');
    const d = sheet('Leave this session?', `<p class="muted">You’ve answered ${c.res.length} of ${c.ids.length}. Everything so far is saved.</p><div class="stack" style="margin-top:1.2rem"><button class="btn" data-x="later">Finish it later</button><button class="btn soft" data-x="end">End now and see results</button><button class="btn soft" data-x="stay">Carry on</button></div>`);
    d.addEventListener('click', e => { const x = e.target.closest('[data-x]')?.dataset.x; if (!x) return; closeSheet(); if (x === 'later') go('today'); if (x === 'end') finish(true); });
  },
  query: () => query(item().id),
};
document.addEventListener('visibilitychange', () => {
  if (!answering()) return;
  if (document.hidden) { lap(); save(); } else clockStart = Date.now();
});

export function query(id) {
  const old = S.reports.find(r => r.id === id);
  const d = sheet('Query this question', `<p class="muted">Say what looks wrong. Your notes are kept in Settings, where you can copy them all to send on.</p><textarea id="q-note" aria-label="What looks wrong?" placeholder="For example: I think the notice period is different" style="margin-top:1rem">${esc(old?.note || '')}</textarea>`, { foot: '<button class="btn" data-x="save">Save</button>', high: true });
  d.addEventListener('click', e => {
    if (!e.target.closest('[data-x]')) return;
    S.reports = S.reports.filter(r => r.id !== id);
    S.reports.push({ id, note: $('#q-note', d).value.trim(), t: Date.now() });
    save(); closeSheet(); toast('Saved in Settings.');
  });
}

/** Close the session and file its result. */
export function finish(show) {
  const c = S.cur;
  if (!c) return;
  const res = c.res.filter(Boolean);
  if (res.length) {
    S.sessions.push({ t: Date.now(), title: c.title, again: c.again, seed: c.seed, before: c.before, n: res.length, right: res.filter(r => r.ok).length, marks: res.reduce((n, r) => n + r.marks, 0), max: res.reduce((n, r) => n + r.max, 0), ms: res.reduce((n, r) => n + r.ms, 0), res: res.map(({ id, marks, max, ans, guess, sig }) => ({ id, marks, max, ans, guess, sig })) });
    // Full answers are only needed for recent sessions.
    if (S.sessions.length > 40) for (const s of S.sessions.slice(0, -40)) { delete s.res; delete s.before; }
    M.snapshot(S);
  }
  S.cur = null;
  save(); flush();
  if (show) go(res.length ? 'done' : 'today', true);
}

const missedIn = s => (s.res || []).filter(r => r.marks < r.max && bank.byId.has(r.id));
const RANK = { none: 0, weak: 1, mid: 2, strong: 3 };
export function done() {
  const s = S.sessions[S.sessions.length - 1];
  if (!s) return { redirect: 'today' };
  const pct = Math.round(s.marks / s.max * 100), missed = missedIn(s), pace = s.ms / 1000 / s.max;
  const v = M.outcomes(S), all = Object.entries(s.before || {}).map(([l, [from]]) => ({ l: bank.lo.get(l), o: v.get(l), from })).filter(m => m.l && m.o.n);
  const started = all.filter(m => m.from === 'none').length, moves = all.filter(m => m.from !== 'none' && m.o.state !== m.from).sort((a, b) => RANK[b.o.state] - RANK[a.o.state]);
  const line = pct >= 80 ? 'Well above the pass mark.' : pct >= 60 ? 'Comfortably above the pass mark.' : pct >= 50 ? 'Just above the pass mark.' : 'Below the pass mark for now. The ones you missed will come back.';
  return {
    full: true, title: 'Results',
    top: topbar({ to: 'today', label: 'Close', shut: true, note: s.title, title: s.title }),
    html: `<section class="score pad"><div class="in"><div><h1 class="sr">Results: ${pct}%</h1><p class="num" aria-hidden="true" style="margin:0;color:inherit">${pct}<small>%</small></p><p><b>${s.marks} of ${plural(s.max, 'mark')}</b><br>${s.right} of ${plural(s.n, 'question')} fully right. ${line}</p></div>${sign(pct / 100)}</div></section>
<div class="pad">
${missed.length ? `<section class="block"><div class="h"><h2>Look at these again</h2></div><div class="rows">${missed.map((r, i) => { const x = bank.byId.get(r.id); return `<button class="row num" data-act="look" data-i="${s.res.indexOf(r)}"><span class="list-n bad">${icon('cross')}</span><span class="t">${esc(x.title || x.parts[0].q.split('\n')[0])}</span><span class="s">${esc(bank.lo.get(x.los[0]).title)}</span><span class="r">${icon('next')}</span></button>`; }).join('')}</div></section>` : `<section class="block"><h2>Nothing missed</h2><p class="muted">Every question right. They’ll come back later to check they’ve stuck.</p></section>`}
${moves.length || started ? `<section class="block moves"><h2>What changed</h2>${started ? `<p class="muted">You started ${plural(started, 'new topic')}, and have ${[...v.values()].filter(o => !o.n).length} of 88 still to begin.</p>` : ''}<div class="${moves.length ? 'rows' : ''}" style="margin-top:.8rem">${moves.map(m => `<button class="row" data-act="go" data-to="point-${m.l.id}"><span class="t">${esc(m.l.title)}</span><span class="r"><span class="state ${m.o.state}">${M.stateLabel(m.o)}</span>${icon(RANK[m.o.state] > RANK[m.from] ? 'up' : 'fall')}</span></button>`).join('')}</div></section>` : ''}
<section class="block"><h2>Pace</h2><p>You took about <b>${plural(Math.max(1, Math.round(pace)), 'second')} a mark</b>. The exam allows 72. ${pace > 72 ? 'Speed comes with practice, so aim for accuracy first.' : 'That’s inside exam pace.'}</p></section>
</div>`,
    dock: `${missed.length ? '<button class="btn soft" data-act="retry">Retry missed</button>' : ''}<button class="btn" data-act="more">${s.again ? 'Another session' : 'Done'}</button>`,
  };
}
act.done = {
  look: b => go(`look-${b.dataset.i}`),
  retry: () => { const s = S.sessions[S.sessions.length - 1]; begin(missedIn(s).map(r => r.id), 'Missed questions', s.again); },
  more: () => { const s = S.sessions[S.sessions.length - 1]; s.again ? again(s.again, s.title) : go('today'); },
};
export const sessionSize = () => S.set.size20 || 20;
/** Four questions on each of the weakest topics, unseen ones first. */
export const weakIds = () => M.shuffled([...new Set(M.weakest(S, 3).flatMap(o => M.choose(S, { lo: o.id, n: 99 }).filter(id => id[0] !== 'S').slice(0, 4)))], Date.now());
export function again(o, title) {
  const weak = o.kind === 'weak' ? weakIds() : [];
  if (weak.length) return begin(weak, title, o);
  if (o.kind) return begin(M.smart(S, sessionSize()).ids, 'Today’s session', { kind: 'smart' });
  begin(M.choose(S, o), title, o);
}

/** A note for when a question has been corrected since it was answered. */
export const changed = (sig, x) => (sig && sig !== M.sig(x) ? '<p class="info" style="margin-bottom:1rem">This question has been corrected since you answered it, so your old answer isn’t shown. Your mark hasn’t changed.</p>' : '');
/** One past answer from the latest session, with its explanation. */
export function look(i) {
  const s = S.sessions[S.sessions.length - 1], r = s?.res?.[+i], x = bank.byId.get(r?.id);
  if (!x) return { redirect: 'today' };
  const missed = missedIn(s).map(q => s.res.indexOf(q)), at = missed.indexOf(+i), nxt = missed[at + 1];
  return {
    full: true, title: 'Review',
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="done" aria-label="Back to results">${icon('back')}</button><span class="mid">Missed ${at + 1} of ${missed.length}</span>${M.isScenario(x) ? `<button class="iconbtn" data-act="facts" data-id="${x.id}" aria-label="Show the facts">${icon('facts')}</button>` : ''}<button class="iconbtn ${S.q[x.id]?.f ? 'on' : ''}" data-act="flag" data-id="${x.id}" aria-label="Flag this question" aria-pressed="${!!S.q[x.id]?.f}">${icon('flag')}</button></div></div>`,
    html: `<article class="q pad"><p class="meta"><span>${marksText(x.m)}</span></p>${changed(r.sig, x)}${itemHTML(x, { ans: changed(r.sig, x) ? [] : r.ans || [], seed: s.seed, show: true })}<div class="tail"><button class="quiet" data-act="query" data-id="${x.id}">Something wrong with this question?</button></div></article>`,
    dock: nxt == null ? '<button class="btn" data-act="back" data-to="done">Back to results</button>' : `<button class="btn" data-act="look" data-i="${nxt}">Next one you missed</button>`,
  };
}
act.look = { look: b => go(`look-${b.dataset.i}`, true) };
