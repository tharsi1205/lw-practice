// Timed mock exams: exam-style navigation, no feedback until the end, saved after every answer.
import { AREAS, bank } from './bank.js';
import { S, save, flush } from './store.js';
import * as M from './model.js';
import { $, esc, icon, tape, sheet, closeAll, closeSheet, ask, toast, clock, mins, when, plural, topbar, hush, longDay, emo } from './ui.js';
import { itemHTML, answerTap, showFacts, marksText } from './question.js';
import { flagButton, setFlag } from './parts.js';
import { examRow } from './exam.js';
import { go, act, render, turn, here } from './router.js';
import { begin, changed, drill } from './player.js';

const nameOf = k => (k === 'short' ? 'Short test' : `Mock ${k}`);
const attempts = k => S.mocks.map((m, i) => ({ m, i })).filter(x => String(x.m.k) === String(k));
/** When it would be best to sit this mock, or '' if there is no exam date or it has been sat. */
const dateFor = k => { const d = M.mockDates(S).find(x => x.k === k); return !d ? '' : d.due ? 'today' : longDay(d.t); };

export function mocks() {
  const live = S.mock;
  const row = k => {
    const done = attempts(k), last = done[done.length - 1], on = live && String(live.k) === String(k), best = dateFor(k);
    const sub = on ? `In progress, ${clock(live.left)} left` : last ? `Last sat ${when(last.m.t)}${done.length > 1 ? `, ${done.length} attempts` : ''}` : k === 'short' ? '24 marks, 29 minutes' : best ? `Best sat ${best}` : '100 marks, 2 hours';
    return `<button class="mock-card m-${k}" data-act="go" data-to="mock-${k}"><span class="l">${k === 'short' ? '¼' : k}</span><span class="t">${nameOf(k)}</span><span class="s">${sub}</span><span class="r">${last && !on ? `<b>${M.scoreMock(last.m).pct}%</b>` : on ? '<b class="tint">Carry on</b>' : ''}${icon('next')}</span></button>`;
  };
  return {
    tab: 'mocks', title: 'Mocks',
    top: topbar({ title: 'Mocks' }),
    html: `<div class="pad"><header class="head"><h1>Mocks${emo('⏱️')}</h1><p>Two hours and 100 marks, laid out like the real exam. These questions stay out of practice until you’ve sat them.</p></header>
<div class="mocks">${M.MOCKS.map(row).join('')}</div>
<section class="block"><h2>Short on time?</h2><div class="mocks">${row('short')}</div><p class="small muted gap-s">A quarter-length test at exam pace, made fresh each time from practice questions.</p></section>
<section class="block"><h2>The real thing</h2><div class="rows">${examRow()}</div></section></div>`,
  };
}

export function mock(k) {
  if (k !== 'short' && !M.MOCKS.includes(+k)) return { redirect: 'mocks' };
  const done = attempts(k), on = S.mock && String(S.mock.k) === k, short = k === 'short', best = short ? '' : dateFor(+k), met = M.met(S);
  const early = !short && !done.length && !on && met < bank.los.length / 2 && best && best !== 'today';
  const past = done.length ? `<section class="block"><h2>${done.length > 1 ? 'Your results' : 'Your result'}</h2><div class="rows">${[...done].reverse().map(({ m, i }) => { const r = M.scoreMock(m); return `<button class="row" data-act="go" data-to="result-${i}"><span class="t">${r.pct}%, ${r.pct >= 50 ? 'a pass' : 'below the pass mark'}</span><span class="s">${when(m.t)}, ${mins(m.used)}</span><span class="r">${icon('next')}</span></button>`; }).join('')}</div></section>` : '';
  return {
    tab: 'mocks', title: nameOf(k),
    top: topbar({ to: 'mocks', label: 'Back to Mocks', title: nameOf(k) }),
    html: `<div class="pad"><header class="head"><h1>${nameOf(k)}</h1><p>${short ? 'Twelve short questions and one scenario.' : 'A full paper at exam length.'}</p></header>
${past}
${done.length ? '<section class="block"><h2>Sit it again</h2>' : ''}
${early ? `<p class="info gap-b"><b>You’ve started ${met} of ${bank.los.length} topics.</b> There are only four full papers, and each tells you most when you’ve covered the ground. ${best[0].toUpperCase() + best.slice(1)} would be a good day for this one.</p>` : ''}
<dl class="pairs"><div><dt>Time</dt><dd>${short ? '29 min' : '2 hours'}</dd></div><div><dt>Marks</dt><dd>${short ? 24 : 100}</dd></div><div><dt>Section A</dt><dd>${short ? '12 questions' : '45 questions'}</dd></div><div><dt>Section B</dt><dd>${short ? '1 scenario' : '5 scenarios'}</dd></div></dl>
<div class="stack gap-t">${on ? `<button class="btn" data-act="resume">Carry on, ${clock(S.mock.left)} left</button><button class="btn soft" data-act="scrap">Delete this attempt</button>` : `<button class="btn" data-act="sit" data-k="${k}">${done.length && !short ? 'Start again' : 'Start'}</button>`}</div>
${done.length ? '</section>' : ''}
<section class="block"><h2>How it works</h2><ul class="rules"><li>No answers are shown until you submit.</li><li>Flag anything you want to come back to, and jump between questions in any order.</li><li>Section B gives part marks: get one half of a task right and you earn half its marks. In Section A, everything has to be right.</li><li>There’s no penalty for wrong answers, so never leave a blank.</li><li>The clock stops if you leave, so a phone call won’t cost you. The real exam won’t do that.</li>${done.length && !short ? '<li>You’ve seen these questions before, so this score will flatter you a little.</li>' : ''}</ul></section></div>`,
  };
}
act.mock = {
  resume: () => go('sit'),
  scrap: async () => { if (await ask({ title: 'Delete this attempt?', text: 'Your answers so far will be deleted and nothing will be scored.', yes: 'Delete it', danger: true })) { S.mock = null; save(); render(); } },
  sit: async b => {
    const k = b.dataset.k === 'short' ? 'short' : +b.dataset.k;
    if (S.mock && !await ask({ title: `Delete your ${nameOf(S.mock.k)} answers?`, text: `You’re part-way through ${nameOf(S.mock.k)}. Starting ${nameOf(k)} deletes those answers.`, yes: 'Delete and start', no: 'Go back', danger: true })) return;
    const seed = Date.now().toString(36), ids = M.mockIds(S, k, seed), secs = M.mockSeconds(ids);
    S.mock = { k, ids, i: 0, ans: {}, flags: {}, left: secs, total: secs, seed, t: Date.now() };
    M.refit(S);
    save(); go('sit');
  },
};

/* ---- sitting ---- */
let tick = 0, last = 0, beats = 0;
const cur = () => bank.byId.get(S.mock.ids[S.mock.i]);
export function sit() {
  const m = S.mock;
  if (!m) return { redirect: 'mocks' };
  const x = cur(), scene = M.isScenario(x), end = m.i === m.ids.length - 1;
  return {
    full: true, title: `${nameOf(m.k)}, question ${m.i + 1}`,
    top: `<div class="qtop pad"><div class="in three"><span class="side"><button class="iconbtn" data-act="leave" aria-label="Leave the mock">${icon('close')}</button>${scene ? `<button class="iconbtn" data-act="facts" aria-label="Show the facts">${icon('facts')}</button>` : ''}</span><button class="mid" data-act="hide" id="clock-b"><span class="clock" id="clock" aria-hidden="true"></span></button><span class="side">${flagButton(m.flags[x.id])}<button class="iconbtn" data-act="map" aria-label="All questions">${icon('grid')}</button></span></div></div>`,
    html: `<article class="q pad"><h1 class="sr">Question ${m.i + 1} of ${m.ids.length}</h1><p class="meta"><span>Section ${scene ? 'B' : 'A'}, question ${m.i + 1} of ${m.ids.length}</span><span>${marksText(x.m)}</span></p><div id="item">${itemHTML(x, { ans: m.ans[x.id] || [], seed: m.seed })}</div></article>`,
    dock: `<button class="btn soft" data-act="prev" ${m.i ? '' : 'disabled'} aria-label="Previous question">${icon('back')}</button><button class="btn" data-act="${end ? 'map' : 'next'}">${end ? 'Check and submit' : 'Next'}</button>`,
    mount: () => { last = Date.now(); paint(); clearInterval(tick); tick = setInterval(beat, 1000); keepAwake(true); },
    unmount: () => { clearInterval(tick); count(); if (S.mock) save(); },
  };
}
/** Take the time since the last count off what is left. Time with the app put away doesn't count. */
function count() { const m = S.mock, now = Date.now(); if (m && !document.hidden) m.left -= Math.min(Math.max(0, now - last) / 1000, 2); last = now; }
function beat() {
  const m = S.mock;
  if (!m || here.name !== 'sit') return clearInterval(tick);
  count();
  paint();
  if (++beats % 30 === 0) save(); // answers are saved as they are given; this is only the clock
  if (m.left <= 0) { closeAll(); submit(true); }
}
function paint() {
  const c = $('#clock'), m = S.mock;
  if (!c || !m) return;
  const left = Math.max(0, Math.ceil(m.left / 60)), name = `Time left: ${left >= 60 ? `${plural(Math.floor(left / 60), 'hour')} ` : ''}${left % 60 || left < 60 ? plural(left % 60, 'minute') : ''}. Tap to hide or show it.`;
  c.textContent = S.set.hideClock && m.left > 300 ? 'Show time' : clock(m.left);
  c.classList.toggle('low', m.left <= 300);
  if ($('#clock-b').ariaLabel !== name) $('#clock-b').setAttribute('aria-label', name);
}
/* Keep the screen on during a mock: reading a long scenario without touching it would turn it off. */
let awake = null;
async function keepAwake(on) {
  try {
    if (on && (!awake || awake.released)) awake = await navigator.wakeLock?.request('screen');
    if (!on && awake) { const a = awake; awake = null; await a.release(); }
  } catch { /* the phone may refuse, for instance in Low Power Mode */ }
}
document.addEventListener('visibilitychange', () => { if (here.name !== 'sit' || !S.mock) return; if (document.hidden) save(); else { last = Date.now(); keepAwake(true); } });
addEventListener('hashchange', () => setTimeout(() => { if (here.name !== 'sit') keepAwake(false); }));

const status = (m, id) => { const x = bank.byId.get(id), a = m.ans[id]; return M.allAnswered(x, a) ? 'done' : x.parts.some((p, i) => M.isStarted(p, a?.[i])) ? 'part-done' : ''; };
/** How the time is going, by the marks answered so far. */
function pace(m) {
  const used = m.total - m.left, done = m.ids.reduce((n, id) => n + (status(m, id) === 'done' ? bank.byId.get(id).m : 0), 0), off = Math.round(done * M.MINUTES_PER_MARK - used / 60);
  return S.set.hideClock || used < 300 ? '' : Math.abs(off) < 3 ? ' You’re on time.' : ` You’re about ${Math.abs(off)} minutes ${off > 0 ? 'ahead' : 'behind'}.`;
}
function map() {
  const m = S.mock, cell = (id, i) => { const s = status(m, id); return `<button class="${s} ${i === m.i ? 'here' : ''} ${m.flags[id] ? 'flag' : ''}" data-jump="${i}" aria-label="Question ${i + 1}, ${s === 'done' ? 'answered' : s ? 'part answered' : 'not answered'}${m.flags[id] ? ', flagged' : ''}">${i + 1}</button>`; };
  const cut = m.ids.findIndex(id => M.isScenario(bank.byId.get(id))), left = m.ids.filter(id => status(m, id) !== 'done').length, fl = Object.keys(m.flags).length;
  const d = sheet('All questions', `<p class="muted">${left ? `${plural(left, 'question')} not finished` : 'Every question answered'}${fl ? `, ${fl} flagged` : ''}.${left ? pace(m) : ''}</p><h3 class="gap-t">Section A</h3><div class="navgrid">${m.ids.slice(0, cut).map(cell).join('')}</div><h3 class="gap-t">Section B</h3><div class="navgrid">${m.ids.slice(cut).map((id, i) => cell(id, i + cut)).join('')}</div><p class="key" aria-hidden="true"><span><i class="done"></i>Answered</span><span><i class="part-done"></i>Part answered</span><span><i></i>Not answered</span></p>`, { foot: '<button class="btn" data-x="submit">Submit</button>' });
  d.addEventListener('click', async e => {
    const j = e.target.closest('[data-jump]');
    if (j) { closeSheet(); m.i = +j.dataset.jump; save(); turn(''); return; }
    if (e.target.closest('[data-x=submit]')) {
      closeSheet();
      if (await ask({ title: 'Submit your answers?', text: left ? `${plural(left, 'question')} ${left === 1 ? 'isn’t' : 'aren’t'} finished. There’s no penalty for guessing.` : 'You can’t change them afterwards.', yes: 'Submit', no: 'Go back' })) submit(false);
    }
  });
}
function submit(timeUp) {
  const m = S.mock;
  if (!m) return;
  clearInterval(tick);
  const now = Date.now(), used = Math.round(m.total - Math.max(0, m.left));
  for (const id of m.ids) { const x = bank.byId.get(id); if (x) { M.record(S, x, m.ans[id] || [], { src: 'm', now, ms: used * 1000 / m.ids.length }); if (m.flags[id] && !S.q[id].f) S.q[id].f = 1; } }
  S.mocks.push({ k: m.k, t: now, ids: m.ids, ans: m.ans, flags: m.flags, seed: m.seed, sig: m.sig, got: M.markPaper(m), used });
  S.mock = null;
  M.snapshot(S);
  save(); flush();
  filter = 'missed';
  go(`result-${S.mocks.length - 1}`, true);
  if (timeUp) toast('Time’s up. Your answers have been submitted.');
}
const move = n => { S.mock.i += n; save(); turn(n > 0 ? 'push' : 'back'); hush(220); }; // a mock is often skimmed, so quick taps on Next count
const tapped = b => { const x = cur(), a = (S.mock.ans[x.id] ||= []); answerTap(b, x, a, S.mock.seed, save); };
act.sit = {
  pick: tapped, say: tapped, match: tapped, next: () => move(1), prev: () => move(-1), map, facts: () => showFacts(cur()),
  hide: () => { S.set.hideClock = !S.set.hideClock; save(); paint(); },
  flag: b => { const f = S.mock.flags, id = cur().id; if (f[id]) delete f[id]; else f[id] = 1; save(); setFlag(b, !!f[id]); },
  leave: async () => { save(); if (await ask({ title: 'Leave the mock?', text: 'Your answers are saved and the clock stops until you come back.', yes: 'Leave', no: 'Stay' })) go('mocks'); },
};

/* ---- results ---- */
let filter = 'missed';
/** The questions of a finished paper with the marks given at the time. */
function marked(m) { const got = m.got || M.markPaper(m); return m.ids.map((id, n) => ({ id, n, x: bank.byId.get(id), got: got[id]?.[0] ?? 0, max: got[id]?.[1] ?? 1 })).filter(q => q.x); }
const kept = (m, q) => filter === 'all' || (filter === 'missed' ? q.got < q.max : m.flags[q.id]);
const areaName = id => AREAS.find(a => a.id === id).name;
/** Where the marks went: on each topic, most first, and on questions left unfinished, which say nothing about a topic. */
function lost(m) {
  const by = new Map(), blank = { n: 0, marks: 0 };
  for (const { x, got, max } of marked(m)) if (got < max) {
    if (!M.allAnswered(x, m.ans[x.id])) blank.n++;
    x.parts.forEach((p, i) => {
      const a = m.ans[x.id]?.[i], n = x.parts.length === 1 ? max - got : p.m - M.partMarks(p, a, true);
      if (!M.isAnswered(p, a)) blank.marks += n; else if (n) by.set(p.lo, (by.get(p.lo) || 0) + n);
    });
  }
  return { blank, topics: [...by].sort((a, b) => b[1] - a[1]).slice(0, 5) };
}
const isBlank = (m, x) => !x.parts.some((p, i) => M.isStarted(p, m.ans[x.id]?.[i]));
export function result(i) {
  const m = S.mocks[+i];
  if (!m) return { redirect: 'mocks' };
  const r = M.scoreMock(m), short = m.k === 'short', list = marked(m), show = list.filter(q => kept(m, q)), bad = list.filter(q => q.got < q.max), { blank, topics: costly } = lost(m);
  const need = Math.ceil(r.max / 2) - r.marks, line = r.pct < 50 ? `${plural(Math.max(1, need), 'more mark')} would have passed.` : r.pct === 50 ? 'Exactly on the pass mark.' : r.pct < 60 ? 'Over the pass mark, without much to spare.' : 'A comfortable margin.';
  const chip = (f, t, n) => `<button class="chip" data-act="filter" data-f="${f}" aria-pressed="${filter === f}">${t} (${n})</button>`;
  return {
    full: true, title: `${nameOf(m.k)} results`,
    top: topbar({ to: 'mocks', label: 'Back to Mocks', note: `${nameOf(m.k)}, ${when(m.t)}`, title: `${nameOf(m.k)}, ${when(m.t)}` }),
    html: `<section class="score pad"><h1 class="sr">Results: ${r.pct}%</h1><div class="in"><p class="num" aria-hidden="true">${r.pct}<small>%</small></p><p><b class="big">${r.pct >= 50 ? 'A pass' : 'Not a pass yet'}</b><br>${r.marks} of ${r.max} marks. ${line}</p></div><div class="scale" aria-hidden="true"><i style="--v:${r.pct / 100}"></i><b></b><span>Pass mark 50%</span></div></section>
<div class="pad"><section class="block panel"><dl class="pairs"><div><dt>Section A</dt><dd>${r.a[0]} of ${r.a[1]}</dd></div><div><dt>Section B</dt><dd>${r.b[0]} of ${r.b[1]}</dd></div><div><dt>Time used</dt><dd>${m.used < 60 ? 'Under 1 min' : mins(m.used)}</dd></div><div><dt>Fully right</dt><dd>${r.right} of ${m.ids.length}</dd></div></dl>${blank.n ? `<p class="info gap-t"><b>You left ${plural(blank.n, 'question')} unfinished, worth ${plural(blank.marks, 'mark')}.</b> A blank earns nothing and a wrong answer costs nothing. With five minutes left, put an answer on every question.</p>` : ''}</section>
${costly.length ? `<section class="block"><h2>Topics that cost you most</h2><div class="rows">${costly.map(([lo, n]) => `<button class="row" data-act="go" data-to="point-${lo}"><span class="t">${esc(bank.lo.get(lo).title)}</span><span class="r">${plural(n, 'mark')} lost${icon('next')}</span></button>`).join('')}</div><button class="btn soft gap-t" data-act="topics">Practise ${costly.length > 1 ? `these ${costly.length}` : 'this one'}</button></section>` : ''}
${short ? '' : `<section class="block"><h2>Marks by area</h2><div class="areabars panel">${AREAS.filter(a => r.by[a.id]).map(a => [a, r.by[a.id]]).sort((p, q) => p[1][0] / p[1][1] - q[1][0] / q[1][1]).map(([a, [g, t]]) => `<button data-act="go" data-to="area-${a.id}"><span>${a.name}</span><span class="p">${g} of ${t}</span>${tape(g / t)}</button>`).join('')}</div></section>`}
<section class="block"><div class="h"><h2>Go through it</h2>${bad.length ? '<button class="link" data-act="retry">Retry mistakes</button>' : ''}</div><div class="filter">${chip('missed', 'Mistakes', bad.length)}${chip('flag', 'Flagged', list.filter(q => m.flags[q.id]).length)}${chip('all', 'All', list.length)}</div>
<div class="rows">${show.map(q => `<button class="row num" data-act="go" data-to="review-${i}-${q.n}"><span class="list-n ${q.got === q.max ? 'good' : isBlank(m, q.x) ? 'soft' : 'bad'}">${q.n + 1}</span><span class="t">${esc(q.x.title || bank.lo.get(q.x.los[0]).title)}</span><span class="s">${esc(M.isScenario(q.x) ? areaName(q.x.area) : q.x.parts[0].q.split('\n')[0])}</span><span class="r">${isBlank(m, q.x) ? 'Blank' : `${q.got}/${q.max}`}${icon('next')}</span></button>`).join('') || '<p class="muted gap-s">Nothing here.</p>'}</div></section></div>`,
    dock: bad.length ? `<button class="btn soft auto" data-act="go" data-to="today">Done</button><button class="btn" data-act="over">Go over ${plural(bad.length, 'mistake')}</button>` : '<button class="btn" data-act="go" data-to="today">Done</button>',
  };
}
act.result = {
  filter: b => { filter = b.dataset.f; render({ keep: true }); },
  topics: () => { const m = S.mocks[+here.args[0]]; drill(lost(m).topics.map(t => t[0]), `Topics from ${m.k === 'short' ? 'your short test' : nameOf(m.k)}`); },
  over: () => { filter = 'missed'; const i = here.args[0]; go(`review-${i}-${marked(S.mocks[+i]).find(q => q.got < q.max).n}`); },
  retry: () => { const m = S.mocks[+here.args[0]]; m.over = 1; begin(marked(m).filter(q => q.got < q.max).map(q => q.id), `${nameOf(m.k)}, mistakes`); },
};

export function review(i, n) {
  const m = S.mocks[+i], x = bank.byId.get(m?.ids[+n]);
  if (!x) return { redirect: 'mocks' };
  const all = marked(m), { got, max } = all.find(q => q.n === +n), pos = all.filter(q => kept(m, q)).map(q => q.n), old = changed(m.sig?.[x.id], x);
  const nxt = pos.find(k => k > +n), prv = [...pos].reverse().find(k => k < +n);
  if (nxt == null && !m.over && got < max) { m.over = 1; save(); } // been through them all: Today stops asking
  return {
    full: true, title: `Question ${+n + 1}`,
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="result-${i}" aria-label="Back to results">${icon('back')}</button><span class="mid" aria-hidden="true">Question ${+n + 1}<small>${got} of ${marksText(max)}</small></span>${M.isScenario(x) ? `<button class="iconbtn" data-act="facts" data-id="${x.id}" aria-label="Show the facts">${icon('facts')}</button>` : ''}${flagButton(S.q[x.id]?.f, x.id)}</div></div>`,
    html: `<article class="q pad"><h1 class="sr">Question ${+n + 1}: ${got} of ${marksText(max)}</h1>${old}${itemHTML(x, { ans: old ? [] : m.ans[x.id] || [], seed: m.seed, show: true })}<div class="tail"><button class="quiet" data-act="query" data-id="${x.id}">Something wrong with this question?</button></div></article>`,
    dock: `<button class="btn soft" data-act="turn" data-to="review-${i}-${prv}" ${prv == null ? 'disabled' : ''} aria-label="Previous question">${icon('back')}</button><button class="btn" data-act="turn" data-to="${nxt == null ? `result-${i}` : `review-${i}-${nxt}`}">${nxt == null ? 'Back to results' : 'Next'}</button>`,
  };
}
act.review = { turn: b => (b.dataset.to.startsWith('result') ? act.all.back(b) : go(b.dataset.to, true)) };
