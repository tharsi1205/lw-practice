// Timed mock exams: exam-style navigation, no feedback until the end, saved after every answer.
import { AREAS, bank } from './bank.js';
import { S, save, flush } from './store.js';
import * as M from './model.js';
import { $, esc, icon, tape, sign, sheet, closeAll, closeSheet, ask, toast, clock, mins, when, plural, topbar } from './ui.js';
import { itemHTML, answerTap, showFacts, marksText } from './question.js';
import { go, act, render, here } from './router.js';
import { changed } from './player.js';

const nameOf = k => (k === 'short' ? 'Short test' : `Mock ${k}`);
const attempts = k => S.mocks.map((m, i) => ({ m, i })).filter(x => String(x.m.k) === String(k));

export function mocks() {
  const live = S.mock;
  const row = k => {
    const done = attempts(k), last = done[done.length - 1], on = live && String(live.k) === String(k);
    const sub = on ? `In progress, ${clock(live.left)} left` : last ? `Last sat ${when(last.m.t)}${done.length > 1 ? `, ${done.length} attempts` : ''}` : k === 'short' ? '24 marks, 29 minutes' : '100 marks, 2 hours';
    return `<button class="row lead" data-act="go" data-to="mock-${k}"><span class="l">${k === 'short' ? '½' : k}</span><span class="t">${nameOf(k)}</span><span class="s">${sub}</span><span class="r">${last && !on ? `<b style="color:var(--ink)">${M.scoreMock(last.m).pct}%</b>` : on ? '<b style="color:var(--fill)">Carry on</b>' : ''}${icon('next')}</span></button>`;
  };
  return {
    tab: 'mocks', title: 'Mocks',
    top: topbar({ title: 'Mocks' }),
    html: `<div class="pad"><header class="head"><h1>Mocks</h1><p>Laid out like the real exam: 45 short questions, then 5 scenarios. The questions in these four papers don’t appear in practice until you’ve sat them.</p></header>
<div class="rows">${M.MOCKS.map(row).join('')}</div>
<section class="block"><h2>Short on time?</h2><div class="rows">${row('short').replace('½', '¼')}</div><p class="small muted" style="margin-top:.8rem">A quarter-length test at exam pace, made fresh each time from practice questions.</p></section></div>`,
  };
}

export function mock(k) {
  if (k !== 'short' && !M.MOCKS.includes(+k)) return { redirect: 'mocks' };
  const done = attempts(k), on = S.mock && String(S.mock.k) === k, short = k === 'short';
  return {
    tab: 'mocks', title: nameOf(k),
    top: topbar({ to: 'mocks', label: 'Back to mocks', title: nameOf(k) }),
    html: `<div class="pad"><header class="head"><h1>${nameOf(k)}</h1><p>${short ? 'Twelve short questions and one scenario.' : 'A full paper at exam length.'}</p></header>
<dl class="pairs"><div><dt>Time</dt><dd>${short ? '29 min' : '2 hours'}</dd></div><div><dt>Marks</dt><dd>${short ? 24 : 100}</dd></div><div><dt>Section A</dt><dd>${short ? '12 questions' : '45 questions'}</dd></div><div><dt>Section B</dt><dd>${short ? '1 scenario' : '5 scenarios'}</dd></div></dl>
<div class="stack" style="margin-top:1.8rem">${on ? `<button class="btn" data-act="resume">Carry on, ${clock(S.mock.left)} left</button><button class="btn soft" data-act="scrap">Scrap this attempt</button>` : `<button class="btn" data-act="sit" data-k="${k}">${done.length && !short ? 'Sit it again' : 'Start'}</button>`}</div>
<section class="block"><h2>How it works</h2><ul class="rules"><li>No answers are shown until you submit.</li><li>Flag anything you want to come back to, and jump between questions in any order.</li><li>There’s no penalty for wrong answers, so never leave a blank.</li><li>The clock stops if you leave, so a phone call won’t cost you. The real exam won’t do that.</li>${done.length && !short ? '<li>You’ve seen these questions before, so this score will flatter you a little.</li>' : ''}</ul></section>
${done.length ? `<section class="block"><h2>Your attempts</h2><div class="rows">${[...done].reverse().map(({ m, i }) => { const r = M.scoreMock(m); return `<button class="row" data-act="go" data-to="result-${i}"><span class="t">${r.pct}%, ${r.pct >= 50 ? 'pass' : 'below the pass mark'}</span><span class="s">${when(m.t)}, ${mins(m.used)}</span><span class="r">${icon('next')}</span></button>`; }).join('')}</div></section>` : ''}</div>`,
  };
}
act.mock = {
  resume: () => go('sit'),
  scrap: async () => { if (await ask({ title: 'Scrap this attempt?', text: 'Your answers so far will be deleted and nothing will be scored.', yes: 'Scrap it', danger: true })) { S.mock = null; save(); render(); } },
  sit: async b => {
    if (S.mock && !await ask({ title: `Leave ${nameOf(S.mock.k)}?`, text: 'You have another test in progress. Starting this one deletes it.', yes: 'Start this one', no: 'Go back', danger: true })) return;
    const k = b.dataset.k === 'short' ? 'short' : +b.dataset.k, seed = Date.now().toString(36), ids = M.mockIds(S, k, seed), secs = M.mockSeconds(ids);
    S.mock = { k, ids, i: 0, ans: {}, flags: {}, left: secs, total: secs, seed, t: Date.now() };
    M.refit(S);
    save(); go('sit');
  },
};

/* ---- sitting ---- */
let tick = 0, last = 0;
const cur = () => bank.byId.get(S.mock.ids[S.mock.i]);
export function sit() {
  const m = S.mock;
  if (!m) return { redirect: 'mocks' };
  const x = cur(), scene = M.isScenario(x), end = m.i === m.ids.length - 1;
  return {
    full: true, title: `${nameOf(m.k)}, question ${m.i + 1}`,
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="leave" aria-label="Leave the mock">${icon('close')}</button><button class="mid" data-act="hide" aria-label="Time left. Tap to hide or show."><span class="clock" id="clock"></span></button>${scene ? `<button class="iconbtn" data-act="facts" aria-label="Show the facts">${icon('facts')}</button>` : ''}<button class="iconbtn ${m.flags[x.id] ? 'on' : ''}" data-act="flag" aria-label="Flag to come back to" aria-pressed="${!!m.flags[x.id]}">${icon('flag')}</button><button class="iconbtn" data-act="map" aria-label="All questions">${icon('grid')}</button></div></div>`,
    html: `<article class="q pad"><p class="meta"><span>Section ${scene ? 'B' : 'A'}, question ${m.i + 1} of ${m.ids.length}</span><span>${marksText(x.m)}</span></p><div id="item">${itemHTML(x, { ans: m.ans[x.id] || [], seed: m.seed })}</div></article>`,
    dock: `<button class="btn soft" data-act="prev" ${m.i ? '' : 'disabled'} aria-label="Previous question">${icon('back')}</button><button class="btn" data-act="${end ? 'map' : 'next'}">${end ? 'Check and submit' : 'Next'}</button>`,
    mount: () => { last = Date.now(); paint(); clearInterval(tick); tick = setInterval(beat, 1000); },
    unmount: () => { clearInterval(tick); if (S.mock) save(); },
  };
}
let beats = 0;
function beat() {
  const m = S.mock, now = Date.now();
  if (!m || here.name !== 'sit') return clearInterval(tick);
  if (!document.hidden) m.left -= Math.min(Math.max(0, now - last) / 1000, 2); // time away doesn't count
  last = now;
  paint();
  if (++beats % 5 === 0) save();
  if (m.left <= 0) { closeAll(); submit(true); }
}
function paint() {
  const c = $('#clock'), m = S.mock;
  if (!c || !m) return;
  c.textContent = S.set.hideClock && m.left > 300 ? 'Show time' : clock(m.left);
  c.classList.toggle('low', m.left <= 300);
}
const status = (m, id) => { const x = bank.byId.get(id), a = m.ans[id]; return M.allAnswered(x, a) ? 'done' : x.parts.some((p, i) => M.isStarted(p, a?.[i])) ? 'part-done' : ''; };
function map() {
  const m = S.mock, cell = (id, i) => { const s = status(m, id); return `<button class="${s} ${i === m.i ? 'here' : ''} ${m.flags[id] ? 'flag' : ''}" data-jump="${i}" aria-label="Question ${i + 1}, ${s === 'done' ? 'answered' : s ? 'part answered' : 'not answered'}${m.flags[id] ? ', flagged' : ''}">${i + 1}</button>`; };
  const cut = m.ids.findIndex(id => M.isScenario(bank.byId.get(id))), left = m.ids.filter(id => status(m, id) !== 'done').length, fl = Object.keys(m.flags).length;
  const d = sheet('All questions', `<p class="muted">${left ? `${plural(left, 'question')} not finished` : 'Every question answered'}${fl ? `, ${fl} flagged` : ''}.</p><h3 style="margin-top:1rem">Section A</h3><div class="navgrid">${m.ids.slice(0, cut).map(cell).join('')}</div><h3 style="margin-top:1.2rem">Section B</h3><div class="navgrid">${m.ids.slice(cut).map((id, i) => cell(id, i + cut)).join('')}</div>`, { foot: '<button class="btn" data-x="submit">Submit</button>' });
  d.addEventListener('click', async e => {
    const j = e.target.closest('[data-jump]');
    if (j) { closeSheet(); m.i = +j.dataset.jump; save(); render(); window.scrollTo(0, 0); return; }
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
const move = n => { S.mock.i += n; save(); render({ how: n > 0 ? 'push' : 'back' }); window.scrollTo(0, 0); };
const tapped = b => { const x = cur(), a = (S.mock.ans[x.id] ||= []); answerTap(b, x, a, S.mock.seed, save); };
act.sit = {
  pick: tapped, say: tapped, match: tapped, next: () => move(1), prev: () => move(-1), map, facts: () => showFacts(cur()),
  hide: () => { S.set.hideClock = !S.set.hideClock; save(); paint(); },
  flag: b => { const f = S.mock.flags, id = cur().id; if (f[id]) delete f[id]; else f[id] = 1; save(); b.classList.toggle('on', !!f[id]); b.setAttribute('aria-pressed', !!f[id]); },
  leave: async () => { save(); if (await ask({ title: 'Leave the mock?', text: 'Your answers are saved and the clock stops until you come back.', yes: 'Leave', no: 'Stay' })) go('mocks'); },
};

/* ---- results ---- */
let filter = 'missed';
/** The questions of a finished paper with the marks given at the time. */
function marked(m) { const got = m.got || M.markPaper(m); return m.ids.map((id, n) => ({ id, n, x: bank.byId.get(id), got: got[id]?.[0] ?? 0, max: got[id]?.[1] ?? 1 })).filter(q => q.x); }
const areaName = id => AREAS.find(a => a.id === id).name;
export function result(i) {
  const m = S.mocks[+i];
  if (!m) return { redirect: 'mocks' };
  const r = M.scoreMock(m), pass = r.pct >= 50, short = m.k === 'short', list = marked(m);
  const show = list.filter(q => filter === 'all' || (filter === 'missed' ? q.got < q.max : m.flags[q.id]));
  const chip = (f, t, n) => `<button class="chip" data-act="filter" data-f="${f}" aria-pressed="${filter === f}">${t} (${n})</button>`;
  return {
    full: true, title: `${nameOf(m.k)} result`,
    top: topbar({ to: 'mocks', label: 'Back to mocks', note: `${nameOf(m.k)}, ${when(m.t)}`, title: `${nameOf(m.k)}, ${when(m.t)}` }),
    html: `<section class="score pad"><div class="in"><div><h1 class="sr">Result: ${r.pct}%</h1><p class="num" aria-hidden="true" style="margin:0;color:inherit">${r.pct}<small>%</small></p><p><b>${pass ? 'A pass' : 'Below the pass mark'}</b><br>${r.marks} of ${r.max} marks. ${pass ? r.pct >= 60 ? 'A comfortable margin over 50%.' : 'Over the 50% pass mark, without much to spare.' : `${plural(Math.max(1, Math.ceil(r.max / 2) - r.marks), 'more mark')} would have passed.`}</p></div>${sign(r.pct / 100)}</div></section>
<div class="pad"><section class="block"><dl class="pairs"><div><dt>Section A</dt><dd>${r.a[0]} of ${r.a[1]}</dd></div><div><dt>Section B</dt><dd>${r.b[0]} of ${r.b[1]}</dd></div><div><dt>Time used</dt><dd>${m.used < 60 ? 'Under 1 min' : mins(m.used)}</dd></div><div><dt>Fully right</dt><dd>${r.right} of ${m.ids.length}</dd></div></dl></section>
${short ? '' : `<section class="block"><h2>Marks by area</h2><div class="areabars">${AREAS.filter(a => r.by[a.id]).map(a => [a, r.by[a.id]]).sort((p, q) => p[1][0] / p[1][1] - q[1][0] / q[1][1]).map(([a, [g, t]]) => `<button data-act="go" data-to="area-${a.id}"><span>${a.name}</span><span class="p">${g} of ${t}</span>${tape(g / t)}</button>`).join('')}</div></section>`}
<section class="block"><h2>Go through it</h2><div class="filter">${chip('missed', 'Missed', list.filter(q => q.got < q.max).length)}${chip('flag', 'Flagged', list.filter(q => m.flags[q.id]).length)}${chip('all', 'All', list.length)}</div>
<div class="rows">${show.map(q => `<button class="row num" data-act="go" data-to="review-${i}-${q.n}"><span class="list-n ${q.got === q.max ? 'good' : 'bad'}">${q.n + 1}</span><span class="t">${esc(q.x.title || q.x.parts[0].q.split('\n')[0])}</span><span class="s">${esc(M.isScenario(q.x) ? areaName(q.x.area) : bank.lo.get(q.x.los[0]).title)}</span><span class="r">${q.got}/${q.max}${icon('next')}</span></button>`).join('') || '<p class="muted" style="padding:1rem 0">Nothing here.</p>'}</div></section></div>`,
    dock: `${list.some(q => q.got < q.max) ? '<button class="btn soft" data-act="retry">Retry missed</button>' : ''}<button class="btn" data-act="go" data-to="today">Done</button>`,
  };
}
act.result = {
  filter: b => { filter = b.dataset.f; render({ keep: true }); },
  retry: async () => { const m = S.mocks[+here.args[0]], { begin } = await import('./player.js'); begin(marked(m).filter(q => q.got < q.max).map(q => q.id), `${nameOf(m.k)}, missed`); },
};

export function review(i, n) {
  const m = S.mocks[+i], x = bank.byId.get(m?.ids[+n]);
  if (!x) return { redirect: 'mocks' };
  const all = marked(m), { got, max } = all.find(q => q.n === +n), pos = all.filter(q => filter === 'all' || (filter === 'missed' ? q.got < q.max : m.flags[q.id])).map(q => q.n), old = changed(m.sig?.[x.id], x);
  const nxt = pos.find(k => k > +n), prv = [...pos].reverse().find(k => k < +n);
  return {
    full: true, title: `Question ${+n + 1}`,
    top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="result-${i}" aria-label="Back to the result">${icon('close')}</button><span class="mid">Question ${+n + 1}<small>${got} of ${marksText(max)}</small></span>${M.isScenario(x) ? `<button class="iconbtn" data-act="facts" data-id="${x.id}" aria-label="Show the facts">${icon('facts')}</button>` : ''}<button class="iconbtn ${S.q[x.id]?.f ? 'on' : ''}" data-act="flag" data-id="${x.id}" aria-label="Flag this question" aria-pressed="${!!S.q[x.id]?.f}">${icon('flag')}</button></div></div>`,
    html: `<article class="q pad">${old}${itemHTML(x, { ans: old ? [] : m.ans[x.id] || [], seed: m.seed, show: true })}<div class="tail"><button class="quiet" data-act="query" data-id="${x.id}">Something wrong with this question?</button></div></article>`,
    dock: `<button class="btn soft" data-act="turn" data-to="review-${i}-${prv}" ${prv == null ? 'disabled' : ''} aria-label="Previous">${icon('back')}</button><button class="btn" data-act="turn" data-to="${nxt == null ? `result-${i}` : `review-${i}-${nxt}`}">${nxt == null ? 'Back to the result' : 'Next'}</button>`,
  };
}
act.review = { turn: b => (b.dataset.to.startsWith('result') ? act.all.back(b) : go(b.dataset.to, true)) };
