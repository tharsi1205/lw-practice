// Today, Practise, topic pages, Progress, flashcards, Settings and first-run set-up.
import { AREAS, bank } from './bank.js';
import { S, save, flush, look as applyLook, exportText, readBackup, restore, wipe, storageBroken, protect } from './store.js';
import * as M from './model.js';
import { $, $$, esc, icon, tape, sign, sheet, closeSheet, ask, toast, when, plural, topbar } from './ui.js';
import { notesHTML, showNotes } from './question.js';
import { begin, again, query, sessionSize as size, weakIds } from './player.js';
import { go, act, render, here } from './router.js';

export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/* ---- Today ---- */
let plan = null, planFor = '';
function todayPlan() {
  const key = `${S.ev.length}/${size()}/${S.set.focus}/${S.mocks.length}/${M.dayKey()}`;
  if (planFor !== key) { plan = M.smart(S, size()); planFor = key; }
  return plan;
}
export function today() {
  if (!S.set.setup) return { redirect: 'welcome' };
  const left = M.daysTo(S.set.exam), est = M.estimate(S), sec = M.secure(S), p = todayPlan(), cur = S.cur;
  const day = S.days[M.dayKey()]?.n || 0, met = day >= S.set.goal;
  const count = left == null ? `<button class="unit" data-act="go" data-to="settings" style="text-decoration:underline;text-underline-offset:.15em">Set your exam date</button>`
    : left > 0 ? `<span class="num">${left}</span><span class="unit">${left === 1 ? 'day' : 'days'} to go</span>`
      : left === 0 ? '<span class="num word">It’s today</span><span class="unit">Good luck</span>' : '<span class="num word">Exam done</span>';
  const parts = [p.count.review && `${p.count.review} to review`, p.count.weak && `${p.count.weak} on weak spots`, p.count.fresh && `${p.count.fresh} new`].filter(Boolean).join(', ');
  const need = M.ENOUGH - S.ev.length;
  const week = [...Array(7)].map((_, i) => { const t = M.midnight(Date.now(), i - 6), n = S.days[M.dayKey(t)]?.n || 0; return { n, d: new Date(t).toLocaleDateString('en-GB', { weekday: 'narrow' }), full: new Date(t).toLocaleDateString('en-GB', { weekday: 'long' }), now: i === 6 }; });
  const weak = M.weakest(S, 3), wrong = M.mistakes(S).length, fl = M.flagged(S).length, cards = M.cardsDue(S).length, run = M.streak(S);
  const main = cur ? `<button class="btn" data-act="go" data-to="play">Carry on, question ${cur.i + 1} of ${cur.ids.length}</button><p class="mix">${esc(cur.title)}. <button data-act="start">Start fresh instead</button></p>`
    : `<button class="btn" data-act="start">${met ? 'Do another session' : 'Start today’s session'}</button><p class="mix">${plural(p.ids.length, 'question')}, about ${p.minutes} min${parts ? `: ${parts}` : ''}. <button data-act="tune">Change</button></p>`;
  return {
    tab: 'today', title: 'Today',
    top: topbar({ lead: `<span class="date">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>`, right: `<button class="iconbtn" data-act="go" data-to="settings" aria-label="Settings">${icon('gear')}</button>` }),
    html: `<section class="hero pad"><h1 class="sr">Today</h1><div class="hero-in"><div>${count}<p class="facts-line">${est != null ? `<b>Estimated mark: ${est}%</b><br>if you sat it today. You need 50%.` : `<b>${S.ev.length} of ${M.ENOUGH} answers</b><br>towards your first estimated mark.`}</p></div><div>${sign(sec, `${Math.round(sec * 100)}% of the syllabus secure`)}<p class="sign-cap" aria-hidden="true"><b>${Math.round(sec * 100)}% secure</b>of the syllabus</p></div></div>${main}</section>
<div class="pad">
${storageBroken() ? '<p class="warn" style="margin-top:1rem"><b>Results aren’t being saved.</b> This phone is blocking storage. Turn off Private Browsing, or free up some space.</p>' : ''}
${isIOS && !installed() ? `<button class="resume" data-act="go" data-to="install">${icon('plus')}<span><b>Add it to your Home Screen first</b><span class="small muted">Results saved here don’t move across later.</span></span>${icon('next')}</button>` : ''}
${S.mock ? `<button class="resume" data-act="go" data-to="mock-${S.mock.k}">${icon('mocks')}<span><b>${S.mock.k === 'short' ? 'Short test' : 'Mock ' + S.mock.k} in progress</b><span class="small muted">The clock is stopped.</span></span>${icon('next')}</button>` : ''}
${backupDue() ? `<button class="resume" data-act="go" data-to="backup">${icon('share')}<span><b>Save a backup</b><span class="small muted">You have ${S.ev.length.toLocaleString('en-GB')} answers on this phone only.</span></span>${icon('next')}</button>` : ''}
<section class="block"><div class="h"><h2>${met ? 'Goal reached' : 'Daily goal'}</h2>${run > 1 ? `<span class="small muted">${run} days in a row</span>` : ''}</div><div class="goal"><p class="big">${day}<small> of ${S.set.goal}</small></p><div class="week" role="img" aria-label="Questions in the last seven days: ${week.map(w => `${w.full} ${w.n}`).join(', ')}">${week.map(w => `<div class="${w.now ? 'now' : ''}"><div class="col"><i style="--v:${Math.min(1, w.n / S.set.goal).toFixed(2)}"></i></div>${w.d}</div>`).join('')}</div></div>${ahead()}</section>
<section class="block"><div class="h"><h2>Weakest right now</h2>${weak.length ? '<button class="link" data-act="go" data-to="progress">See all</button>' : ''}</div>${weak.length ? `<div class="rows">${weak.map(pointRow).join('')}</div><button class="btn soft" data-act="weak" style="margin-top:1rem">Practise these ${weak.length > 1 ? weak.length : ''}</button>` : `<p class="muted">${S.ev.length ? 'Nothing stands out yet. This fills in as you answer more.' : 'Answer some questions and the topics you find hardest will show up here.'}</p>`}</section>
${wrong || fl || cards ? `<section class="block"><h2>Waiting for you</h2><div class="rows">${wrong ? `<button class="row" data-act="mistakes"><span class="t">Mistakes to clear</span><span class="s">Get one right and it comes off the list</span><span class="r">${wrong}${icon('next')}</span></button>` : ''}${cards ? `<button class="row" data-act="go" data-to="cards"><span class="t">Flashcards due</span><span class="s">Cases and figures</span><span class="r">${cards}${icon('next')}</span></button>` : ''}${fl ? `<button class="row" data-act="flags"><span class="t">Flagged</span><span class="s">Questions you marked</span><span class="r">${fl}${icon('next')}</span></button>` : ''}</div></section>` : ''}
</div>`,
  };
}
/** One line on whether the daily goal gets through everything before the exam. */
function ahead() {
  const o = M.outlook(S);
  if (!o) return '';
  const text = !o.unseen ? 'You’ve now seen every practice question. Reviews and mocks will do the rest.'
    : o.ready ? `At ${S.set.goal} a day you’ll have seen every practice question by about ${new Date(o.ready).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`
      : `At ${S.set.goal} a day you’ll see about ${o.reach} of the ${o.total} practice questions before your exam.${o.better ? ` ${o.better} a day would cover them all.` : ''}`;
  return `<p class="small muted" style="margin-top:.9rem">${text}${o.better && !o.ready ? ' <button class="inline" data-act="go" data-to="settings">Change goal</button>' : ''}</p>`;
}
const backupDue = () => S.ev.length >= 150 && Date.now() - S.backup > 7 * M.DAY && !S.cur;
function pointRow(o) {
  const l = bank.lo.get(o.id);
  return `<button class="row" data-act="go" data-to="point-${o.id}"><span class="t">${esc(l.title)}</span><span class="s">${o.n ? `${o.right} of ${o.n} right` : `${bank.byLo.get(o.id).filter(x => !x.mock).length} questions`}</span><span class="r"><span class="state ${o.state}">${M.stateLabel(o)}</span>${icon('next')}</span></button>`;
}
const starters = {
  start: () => { const p = todayPlan(); planFor = ''; begin(p.ids, 'Today’s session', { kind: 'smart' }); },
  mistakes: () => begin(M.choose(S, { source: 'missed', n: 20 }), 'Mistakes', { source: 'missed', n: 20 }),
  flags: () => begin(M.choose(S, { source: 'flagged', n: 20 }), 'Flagged questions', null),
  scenes: () => begin(M.choose(S, { type: 'scenario', n: 3 }), 'Scenarios', { type: 'scenario', n: 3 }),
  weak: () => begin(weakIds(), 'Weak spots', { kind: 'weak' }),
};
act.today = { ...starters, tune };
function tune() {
  const area = a => `<button class="chip" data-focus="${a.id}" aria-pressed="${S.set.focus.includes(a.id)}">${a.name}</button>`;
  const d = sheet('Today’s session', `<h3>How many questions?</h3><div class="seg" style="margin:.6rem 0 1.6rem">${[10, 20, 30].map(n => `<button data-size="${n}" aria-pressed="${n === size()}">${n}</button>`).join('')}</div><h3>What are you studying now?</h3><p class="small muted">Pick an area and most new questions will come from it. The rest keep your earlier areas going. Leave them all off to work across the whole syllabus.</p><div class="chips" style="margin-top:.8rem">${AREAS.map(area).join('')}</div>`, { foot: '<button class="btn" data-x="ok">Done</button>', onClose: () => { if (here.name === 'today') render({ keep: true }); } });
  d.addEventListener('click', e => {
    const n = e.target.closest('[data-size]'), f = e.target.closest('[data-focus]');
    if (n) { S.set.size20 = +n.dataset.size; $$('[data-size]', d).forEach(b => b.setAttribute('aria-pressed', b === n)); save(); }
    if (f) { const id = f.dataset.focus, on = !S.set.focus.includes(id); S.set.focus = on ? [...S.set.focus, id].sort() : S.set.focus.filter(x => x !== id); f.setAttribute('aria-pressed', on); save(); }
    if (e.target.closest('[data-x]')) closeSheet();
  });
}

/* ---- Practise ---- */
let term = '';
export function practise() {
  const wrong = M.mistakes(S).length, fl = M.flagged(S).length, sc = M.poolSize(S, { type: 'scenario', source: 'new' }), due = M.cardsDue(S).length;
  return {
    tab: 'practise', title: 'Practise',
    top: topbar({ title: 'Practise' }),
    html: `<div class="pad"><header class="head"><h1>Practise</h1></header>
<label class="search">${icon('search')}<span class="sr">Search topics and cases</span><input type="search" id="find" placeholder="Search topics and cases" value="${esc(term)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>
<div id="found">${found()}</div>
<div id="browse" ${term ? 'hidden' : ''}>
<div class="tiles" style="margin-top:1.1rem">
<button class="tile" data-act="mistakes" ${wrong ? '' : 'disabled'}><span class="n">${wrong}</span><span class="t">${wrong === 1 ? 'Mistake' : 'Mistakes'} to clear</span></button>
<button class="tile" data-act="scenes"><span class="n">${sc}</span><span class="t">New scenarios</span></button>
<button class="tile" data-act="go" data-to="cards"><span class="n">${due || icon('cards')}</span><span class="t">${due ? 'Flashcards due' : 'Flashcards'}</span></button>
<button class="tile" data-act="flags" ${fl ? '' : 'disabled'}><span class="n">${fl}</span><span class="t">Flagged</span></button></div>
<section class="block"><h2>By syllabus area</h2><div class="rows">${AREAS.map(a => {
      const items = bank.area.get(a.id).items.filter(x => !x.mock || M.mockDone(S, x.mock)), done = items.filter(x => S.q[x.id]?.n).length, sec = M.secure(S, a.id);
      return `<button class="row lead" data-act="go" data-to="area-${a.id}"><span class="l">${a.id}</span><span class="t">${a.name}</span><span class="s">${done ? `${done} of ${items.length} answered` : `${items.length} questions`}</span>${tape(sec, `${Math.round(sec * 100)}% secure`)}<span class="r">${icon('next')}</span></button>`;
    }).join('')}</div></section></div></div>`,
    mount: () => {
      const f = $('#find');
      f.addEventListener('input', () => { term = f.value.trim(); $('#found').innerHTML = found(); $('#browse').hidden = !!term; });
      f.addEventListener('keydown', e => { if (e.key === 'Enter') f.blur(); });
    },
  };
}
function found() {
  if (term.length < 2) return term ? '<p class="muted" style="padding:1rem 0">Keep typing…</p>' : '';
  const q = term.toLowerCase().replace(/'/g, '’'), hit = s => s.toLowerCase().includes(q);
  const mk = s => { const i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s) : esc(s.slice(0, i)) + `<mark>${esc(s.slice(i, i + q.length))}</mark>` + esc(s.slice(i + q.length)); };
  const los = bank.los.map(l => [hit(l.title) ? 0 : l.points.some(hit) || l.numbers.some(n => hit(n.k) || hit(n.v)) ? 1 : 9, l]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]);
  const cases = bank.los.flatMap(l => l.cases.map(c => ({ ...c, lo: l.id }))).filter(c => hit(c.n) || hit(c.r) || hit(c.f)).sort((a, b) => hit(b.n) - hit(a.n)).slice(0, 12);
  if (!los.length && !cases.length) return `<p class="muted" style="padding:1.2rem 0">Nothing matches “${esc(term)}”. Try one word, such as “offer” or “dividend”.</p>`;
  return (los.length ? `<section class="block"><h2>Topics</h2><div class="rows">${los.map(l => { const pt = hit(l.title) ? '' : l.points.find(hit) || ''; return `<button class="row" data-act="go" data-to="point-${l.id}"><span class="t">${mk(l.title)}</span><span class="s">${pt ? mk(pt) : esc(AREAS.find(a => a.id === l.id[0]).name)}</span><span class="r">${icon('next')}</span></button>`; }).join('')}</div></section>` : '')
    + (cases.length ? `<section class="block"><h2>Cases</h2><div class="rows">${cases.map(c => `<button class="row" data-act="go" data-to="point-${c.lo}"><span class="t">${mk(c.n)}</span><span class="s">${mk(c.r)}</span><span class="r">${icon('next')}</span></button>`).join('')}</div></section>` : '');
}
act.practise = starters;

/* ---- one area ---- */
const opt = () => ({ n: 10, type: 'all', source: 'mix', ...S.set.opt });
const kindText = (o, n) => (o.type === '1' ? 'one-mark question' : o.type === '2' ? 'two-mark question' : o.type === 'scenario' ? 'scenario' : 'question') + (n === 1 ? '' : 's');
const optText = (o, n) => [n, kindText(o, n), o.source === 'new' ? 'you haven’t seen' : o.source === 'missed' ? 'you got wrong' : ''].filter(Boolean).join(' ');
export function area(id) {
  const a = bank.area.get(id);
  if (!a) return { redirect: 'practise' };
  const v = M.outcomes(S), mine = a.los.map(l => v.get(l.id)), n = mine.reduce((k, o) => k + o.n, 0), right = mine.reduce((k, o) => k + o.right, 0), sec = M.secure(S, id), o = opt(), have = Math.min(o.n, M.poolSize(S, { ...o, area: id }));
  return {
    tab: 'practise', title: a.name,
    top: topbar({ to: 'practise', label: 'Back to Practise', title: a.name }),
    html: `<div class="pad"><header class="head"><h1>${a.name}</h1><p>${n ? `${plural(n, 'answer')} so far, ${Math.round(right / n * 100)}% right.` : 'Not started yet. Read a topic’s key rules first, or go straight in.'}</p></header>
${tape(sec, `${Math.round(sec * 100)}% secure`)}<p class="small muted" style="margin:.45rem 0 1.4rem">${Math.round(sec * 100)}% secure</p>
<button class="btn" data-act="go-area" ${have ? '' : 'disabled'}>${have ? `Practise ${optText(o, have)}` : o.source === 'missed' ? `No ${kindText(o)} to put right here` : `No new ${kindText(o)} left here`}</button><div style="text-align:center"><button class="link" data-act="options">Change what’s in it</button></div>
${Object.entries(a.subs).map(([s, name]) => `<section class="block"><h2>${name}</h2><div class="rows">${mine.filter(x => x.id.startsWith(s)).map(pointRow).join('')}</div></section>`).join('')}</div>`,
  };
}
act.area = {
  'go-area': () => { const o = { ...opt(), area: here.args[0] }; begin(M.choose(S, o), bank.area.get(o.area).name, o); },
  options: () => {
    const o = opt(), id = here.args[0];
    const seg = (k, list) => `<div class="chips" style="margin:.6rem 0 1.5rem">${list.map(([v, t]) => `<button class="chip" data-k="${k}" data-v="${v}" aria-pressed="${String(o[k]) === v}">${t}</button>`).join('')}</div>`;
    const d = sheet('What’s in it', `<h3>How many</h3>${seg('n', [['10', '10'], ['20', '20'], ['30', '30'], ['999', 'All']])}<h3>Kind</h3>${seg('type', [['all', 'Everything'], ['1', '1 mark'], ['2', '2 marks'], ['scenario', 'Scenarios']])}<h3>Which ones</h3>${seg('source', [['mix', 'New ones first'], ['new', 'Only new'], ['missed', 'Only mistakes']])}<p class="muted" id="avail"></p>`, { foot: '<button class="btn" data-x="ok">Done</button>', onClose: () => { if (here.name === 'area') render({ keep: true }); } });
    const avail = () => { const n = M.poolSize(S, { ...o, area: id }); $('#avail', d).textContent = n ? `${plural(n, 'question')} available.` : 'None left of this kind.'; };
    avail();
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-k]');
      if (b) { o[b.dataset.k] = b.dataset.k === 'n' ? +b.dataset.v : b.dataset.v; S.set.opt = { ...o }; save(); $$(`[data-k=${b.dataset.k}]`, d).forEach(x => x.setAttribute('aria-pressed', x === b)); avail(); }
      if (e.target.closest('[data-x]')) closeSheet();
    });
  },
};

/* ---- one syllabus point ---- */
export function point(id) {
  const l = bank.lo.get(id);
  if (!l) return { redirect: 'practise' };
  const o = M.outcomes(S).get(id), a = AREAS.find(x => x.id === id[0]), n = M.poolSize(S, { lo: id }), fresh = M.poolSize(S, { lo: id, source: 'new' }), cards = M.cardPool({ lo: id }).length;
  const i = bank.los.indexOf(l), nxt = bank.los[i + 1];
  return {
    tab: 'practise', title: l.title,
    top: topbar({ to: `area-${a.id}`, label: `Back to ${a.name}`, note: `${a.name}, ${id}`, title: l.title }),
    html: `<div class="pad"><header class="head"><h1>${esc(l.title)}</h1><p><span class="state ${o.state}">${M.stateLabel(o)}</span>${o.n ? ` &nbsp;${o.right} of ${o.n} right, last tried ${when(o.last)}` : ''}</p></header>
<div class="btns"><button class="btn" data-act="go-point" ${n ? '' : 'disabled'}>Practise ${n === 1 ? 'it' : `${Math.min(n, 10)} questions`}</button>${cards ? `<button class="btn soft auto" style="flex:0 0 auto" data-act="deck">${icon('cards')}<span class="sr">Flashcards: </span>${cards}</button>` : ''}</div>
<p class="small muted" style="margin-top:.6rem">${fresh ? `${fresh} you haven’t seen` : n ? 'You’ve seen every question on this' : ''}</p>
<section class="block" style="margin-top:1.6rem"><h2>Key rules</h2>${notesHTML(l)}</section>
${nxt ? `<section class="block"><h2>Next topic</h2><div class="rows">${pointRow(M.outcomes(S).get(nxt.id))}</div></section>` : ''}</div>`,
  };
}
act.point = {
  'go-point': () => { const o = { lo: here.args[0], n: 10 }; begin(M.choose(S, o), bank.lo.get(o.lo).title, o); },
  deck: () => deal({ lo: here.args[0] }, bank.lo.get(here.args[0]).title),
};

/* ---- flashcards ---- */
let deck = null;
export function cards() {
  const due = M.cardsDue(S).length, c = M.cardPool({ kind: 'c' }), n = M.cardPool({ kind: 'n' }), known = k => k.filter(x => (S.cards[x.id]?.b || 0) >= 2).length;
  const row = (kind, name, list, sub) => `<button class="row" data-act="deal" data-kind="${kind}"><span class="t">${name}</span><span class="s">${sub}</span><span class="r">${known(list)}/${list.length}${icon('next')}</span></button>`;
  return {
    tab: 'practise', title: 'Flashcards',
    top: topbar({ to: 'practise', label: 'Back to Practise', title: 'Flashcards' }),
    html: `<div class="pad"><header class="head"><h1>Flashcards</h1><p>Fifteen at a time. Cards you know come back later, and the rest come round again. The count shows how many you know.</p></header>
${due ? `<button class="btn" data-act="deal" data-kind="">Review ${plural(Math.min(due, 15), 'card')} due</button>` : ''}
<div class="rows" style="margin-top:1.4rem">${row('c', 'Cases', c, 'Name on the front, rule on the back')}${row('n', 'Figures', n, 'Time limits, majorities and amounts')}</div>
<section class="block"><h2>By area</h2><div class="rows">${AREAS.map(a => { const l = M.cardPool({ area: a.id }); return `<button class="row" data-act="deal" data-area="${a.id}"><span class="t">${a.name}</span><span class="s">${known(l)} of ${l.length} known</span><span class="r">${icon('next')}</span></button>`; }).join('')}</div></section></div>`,
  };
}
function deal(o, name) {
  const ids = o.due ? M.shuffled(M.cardsDue(S).map(c => c.id), Date.now()).slice(0, 15) : M.chooseCards(S, o);
  if (!ids.length) return toast('No cards here.');
  deck = { ids, i: 0, up: false, knew: 0, total: ids.length, first: new Set(ids), name, from: here.name === 'point' ? `point-${o.lo}` : 'cards' };
  go('deck');
}
act.cards = { deal: b => (b.dataset.area ? deal({ area: b.dataset.area }, AREAS.find(a => a.id === b.dataset.area).name) : b.dataset.kind ? deal({ kind: b.dataset.kind }, b.dataset.kind === 'c' ? 'Cases' : 'Figures') : deal({ due: true }, 'Cards due')) };
export { deckView as deck };
function deckView() {
  if (!deck) return { redirect: 'cards' };
  const k = deck, c = bank.cards.find(x => x.id === k.ids[k.i]);
  const shell = (mid, body, foot) => ({ full: true, title: k.name, top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="${k.from}" aria-label="Close flashcards">${icon('close')}</button>${mid}</div></div>`, html: `<div class="pad">${body}</div>`, dock: foot });
  if (!c) return shell('<span class="mid">Finished</span>', `<div class="card"><p class="front">${k.knew} of ${k.total}</p><p class="back">known first time. ${k.knew === k.total ? 'They’ll come back later to check they’ve stuck.' : 'The others will come up again next time.'}</p></div>`, `<button class="btn" data-act="back" data-to="${k.from}">Done</button>`);
  const kind = c.kind === 'c' ? 'Case' : 'Figure';
  return shell(`${tape(k.knewAll / k.total || 0)}<span class="count">${k.ids.length - k.i} left</span>`,
    k.up ? `<div class="card up"><p class="kind">${esc(bank.lo.get(c.lo).title)}</p><p class="front">${esc(c.front)}</p><p class="back">${esc(c.back)}</p>${c.more ? `<p class="more">${esc(c.more)}</p>` : ''}</div>`
      : `<button class="card" data-act="turn"><span class="kind">${kind}${c.on ? `, on ${esc(c.on[0].toLowerCase() + c.on.slice(1))}` : ''}</span><span class="front">${esc(c.front)}</span><span class="turn">${c.kind === 'c' ? 'What did it decide?' : 'What’s the figure?'} Tap to see</span></button>`,
    k.up ? '<button class="btn soft even" data-act="grade" data-v="0">Not yet</button><button class="btn even" data-act="grade" data-v="1">Knew it</button>' : '<button class="btn" data-act="turn">Show the answer</button>');
}
act.deck = {
  turn: () => { deck.up = true; render(); },
  grade: b => {
    const k = deck, id = k.ids[k.i], knew = b.dataset.v === '1', first = k.first.delete(id);
    if (first || !knew) M.gradeCard(S, id, knew);
    else S.cards[id] = { b: 1, d: M.midnight(Date.now(), 1) };
    if (knew) { k.knewAll = (k.knewAll || 0) + 1; if (first) k.knew++; } else k.ids.push(id);
    k.i++; k.up = false; save(); render({ how: 'push' }); window.scrollTo(0, 0);
  },
};

/* ---- Progress ---- */
export function progress() {
  const est = M.estimate(S), v = M.outcomes(S), sec = M.secure(S), n = S.ev.length, right = S.ev.reduce((k, e) => k + e[3], 0);
  if (!n) return { tab: 'progress', title: 'Progress', top: topbar({ title: 'Progress' }), html: `<div class="pad"><header class="head"><h1>Progress</h1><p>Your weak points, estimated mark and mock scores will build up here once you’ve answered some questions.</p></header><button class="btn" data-act="start">Start a session</button></div>` };
  const weak = M.weakest(S, 5), states = [...v.values()].reduce((c, o) => (c[o.state]++, c), { none: 0, weak: 0, mid: 0, strong: 0 });
  const full = S.mocks.filter(m => m.k !== 'short');
  return {
    tab: 'progress', title: 'Progress',
    top: topbar({ title: 'Progress' }),
    html: `<div class="pad"><header class="head"><h1>Progress</h1></header>
<dl class="pairs"><div><dt>Estimated mark today</dt><dd>${est == null ? '–' : est + '%'}</dd></div><div><dt>Syllabus secure</dt><dd>${Math.round(sec * 100)}%</dd></div><div><dt>Answers</dt><dd>${n.toLocaleString('en-GB')}</dd></div><div><dt>Right</dt><dd>${Math.round(right / n * 100)}%</dd></div></dl>
<p class="small muted" style="margin-top:.8rem">${est == null ? `Your estimated mark appears after ${M.ENOUGH} answers.` : 'The estimate goes by your recent answers and your mock scores. For topics you haven’t started, it assumes your usual score on a first try. It’s a guide, not a prediction.'}</p>
<section class="block"><h2>Weak points</h2>${weak.length ? `<div class="rows">${weak.map(pointRow).join('')}</div><button class="btn soft" data-act="weak" style="margin-top:1rem">Practise the weakest</button>` : '<p class="muted">None showing at the moment. A topic appears here once you’ve got at least one of its questions wrong.</p>'}</section>
<section class="block"><h2>All 88 syllabus points</h2><div class="map">${AREAS.map(a => `<div class="a"><span aria-hidden="true">${a.id}</span><div class="cells">${bank.area.get(a.id).los.map(l => { const o = v.get(l.id); return `<button class="cell ${o.state}" data-act="go" data-to="point-${l.id}" aria-label="${esc(l.title)}: ${M.stateLabel(o)}"></button>`; }).join('')}</div></div>`).join('')}</div><p class="legend">${['strong', 'mid', 'weak', 'none'].map(s => `<span><i class="cell ${s}"></i>${M.STATE[s]} (${states[s]})</span>`).join('')}</p></section>
<section class="block"><h2>How secure each area is</h2><div class="areabars">${AREAS.map(a => [a, M.secure(S, a.id)]).sort((x, y) => x[1] - y[1]).map(([a, s]) => `<button data-act="go" data-to="area-${a.id}"><span>${a.name}</span><span class="p">${Math.round(s * 100)}%</span>${tape(s)}</button>`).join('')}</div></section>
${Object.keys(S.est).length > 1 ? '<section class="block"><h2>Estimated mark over time</h2><div class="chart" id="c-est"></div><p class="tip" id="t-est" aria-live="polite"></p></section>' : ''}
<section class="block"><h2>Questions a day</h2><div class="chart" id="c-days"></div><p class="tip" id="t-days" aria-live="polite"></p></section>
${full.length ? `<section class="block"><h2>Mock scores</h2><div class="areabars">${S.mocks.map((m, i) => ({ m, i })).filter(x => x.m.k !== 'short').map(({ m, i }) => { const p = M.scoreMock(m).pct; return `<button data-act="go" data-to="result-${i}"><span>Mock ${m.k}, ${when(m.t)}</span><span class="p">${p}%</span>${tape(p / 100)}</button>`; }).join('')}</div></section>` : ''}
${S.sessions.length ? `<section class="block"><h2>Recent sessions</h2><div class="rows">${S.sessions.slice(-8).reverse().map(s => `<div class="row"><span class="t">${esc(s.title)}</span><span class="s">${when(s.t)}, ${plural(s.n, 'question')}</span><span class="r">${Math.round(s.marks / s.max * 100)}%</span></div>`).join('')}</div></section>` : ''}</div>`,
    mount: root => { const draw = () => { estChart(); dayChart(); }; draw(); ro?.disconnect(); ro = new ResizeObserver(draw); ro.observe(root); },
    unmount: () => { ro?.disconnect(); ro = null; },
  };
}
let ro = null;
act.progress = { ...starters };
const shortDay = k => new Date(M.parseDay(k)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function dayChart() {
  const box = $('#c-days'); if (!box || box.clientWidth < 100) return;
  const W = box.clientWidth, H = 150, L = 30, B = 22, T = 16, days = [...Array(14)].map((_, i) => { const k = M.dayKey(M.midnight(Date.now(), i - 13)); return { k, ...(S.days[k] || { n: 0, m: 0, x: 0 }) }; });
  const goal = S.set.goal, top = Math.max(goal, ...days.map(d => d.n)), step = [5, 10, 20, 25, 50, 100, 200, 500].find(s => top / s <= 4) || 1000, max = Math.ceil(top * 1.08 / step) * step, y = n => T + (H - T - B) * (1 - n / max), bw = (W - L) / 14, w = Math.min(20, bw - 4);
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Questions answered on each of the last 14 days. ${days.filter(d => d.n).map(d => `${shortDay(d.k)}: ${d.n}`).join(', ')}">${[...Array(Math.round(max / step) + 1)].map((_, i) => `<line class="grid" x1="${L}" x2="${W}" y1="${y(i * step)}" y2="${y(i * step)}"/><text x="${L - 6}" y="${y(i * step) + 4}" text-anchor="end">${i * step}</text>`).join('')}
${days.map((d, i) => { const x = L + bw * i + (bw - w) / 2, h = H - B - y(d.n); return d.n ? `<path class="barp" d="M${x} ${H - B}v${-Math.max(h - 3, 1)}q0-3 3-3h${w - 6}q3 0 3 3v${Math.max(h - 3, 1)}z"/>` : ''; }).join('')}
<line class="ref" x1="${L}" x2="${W}" y1="${y(goal)}" y2="${y(goal)}"/><text class="v" x="${L + 3}" y="${y(goal) - 5}">Goal ${goal}</text>
<text x="${L + bw / 2}" y="${H - 5}" text-anchor="middle">${shortDay(days[0].k)}</text><text x="${W}" y="${H - 5}" text-anchor="end">Today</text>
${days.map((d, i) => `<rect class="hit" data-i="${i}" x="${L + bw * i}" y="0" width="${bw}" height="${H}"/>`).join('')}</svg>`;
  tips(box, $('#t-days'), i => { const d = days[i]; return [`${plural(d.n, 'question')}`, `${i === 13 ? 'today' : shortDay(d.k)}${d.x ? `, ${Math.round(d.m / d.x * 100)}% of the marks` : ''}`]; }, 13);
}
function estChart() {
  const box = $('#c-est'); if (!box || box.clientWidth < 100) return;
  const pts = Object.entries(S.est).sort().map(([k, v]) => ({ k, v, t: M.parseDay(k) })).slice(-60), W = box.clientWidth, H = 170, L = 34, R = 34, B = 22, T = 14, a = pts[0].t, z = pts[pts.length - 1].t, x = t => L + (W - L - R) * (z === a ? 1 : (t - a) / (z - a)), y = v => T + (H - T - B) * (1 - v / 100), end = pts[pts.length - 1];
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated mark over time: ${pts.map(p => `${shortDay(p.k)} ${p.v}%`).join(', ')}">${[0, 25, 50, 75, 100].map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
<line class="ref" x1="${L}" x2="${W - R}" y1="${y(50)}" y2="${y(50)}"/><text class="v" x="${L + 3}" y="${end.v > 50 ? y(50) + 15 : y(50) - 6}">Pass mark 50</text>
<path class="ln" d="M${pts.map(p => `${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join('L')}"/>${pts.length < 15 ? pts.slice(0, -1).map(p => `<circle class="dotp" cx="${x(p.t)}" cy="${y(p.v)}" r="4"/>`).join('') : ''}<circle class="dotp" cx="${x(end.t)}" cy="${y(end.v)}" r="5"/><text class="v" x="${x(end.t) + 9}" y="${y(end.v) + 4}">${end.v}</text>
<text x="${L}" y="${H - 5}">${shortDay(pts[0].k)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${shortDay(end.k)}</text>
${pts.map((p, i) => { const l = i ? (x(pts[i - 1].t) + x(p.t)) / 2 : 0, r = i < pts.length - 1 ? (x(p.t) + x(pts[i + 1].t)) / 2 : W; return `<rect class="hit" data-i="${i}" x="${l}" y="0" width="${r - l}" height="${H}"/>`; }).join('')}</svg>`;
  tips(box, $('#t-est'), i => [`${pts[i].v}%`, `on ${shortDay(pts[i].k)}`], pts.length - 1);
}
/** Tap or hover a mark to read its value in the line underneath. */
function tips(box, out, text, start) {
  const set = i => { const [v, l] = text(i), b = document.createElement('b'); b.textContent = v; out.replaceChildren(b, ' ' + l); };
  set(start);
  box.onpointermove = box.onpointerdown = e => { const h = e.target.closest('.hit'); if (h) set(+h.dataset.i); };
}

/** A date input that says what to do while it is empty (on iPhone the native one is a blank box). */
const dateBox = (id, value, min = '') => `<span class="datebox${value ? '' : ' empty'}"><input type="date" id="${id}" ${min ? `min="${min}"` : ''} value="${esc(value)}"></span>`;
addEventListener('input', e => { if (e.target.type === 'date') e.target.parentElement.classList.toggle('empty', !e.target.value); });

/* ---- Settings ---- */
export function settings() {
  const s = S.set, seg = (k, list) => `<div class="seg" role="radiogroup">${list.map(([v, t]) => `<button role="radio" data-act="set" data-k="${k}" data-v="${v}" aria-checked="${String(s[k]) === String(v)}">${t}</button>`).join('')}</div>`;
  return {
    tab: 'today', title: 'Settings',
    top: topbar({ to: 'today', label: 'Back to Today', title: 'Settings' }),
    html: `<div class="pad"><header class="head"><h1>Settings</h1></header>
<div class="field"><label for="exam">Exam date</label>${dateBox('exam', s.exam)}</div>
<div class="field"><span class="lab">Questions a day</span>${seg('goal', [[20, '20'], [30, '30'], [40, '40'], [60, '60']])}</div>
<div class="field"><span class="lab">Appearance</span>${seg('theme', [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']])}</div>
<div class="field"><span class="lab">Text size</span>${seg('size', [[.92, 'Small'], [1, 'Normal'], [1.12, 'Large'], [1.25, 'Larger']])}</div>
<section class="block"><h2>Your results</h2><div class="rows"><button class="row" data-act="go" data-to="backup"><span class="t">Back up and restore</span><span class="s">${S.backup ? `Last backup ${when(S.backup)}` : 'Never backed up'}</span><span class="r">${icon('next')}</span></button>${S.reports.length ? `<button class="row" data-act="reports"><span class="t">Questions you’ve queried</span><span class="s">Copy them to send on</span><span class="r">${S.reports.length}${icon('next')}</span></button>` : ''}${installed() ? '' : `<button class="row" data-act="go" data-to="install"><span class="t">Add to Home Screen</span><span class="s">Use it full screen and offline</span><span class="r">${icon('next')}</span></button>`}<button class="row" data-act="reset"><span class="t" style="color:var(--bad)">Erase all results</span><span class="s">Start again from nothing</span><span class="r">${icon('next')}</span></button></div></section>
<section class="block"><h2>About</h2><p class="muted">Practice for ACCA Corporate and Business Law (LW, English variant), written to the September 2026 to June 2027 syllabus. It uses the law as it stood on 31 August 2025, which is what ACCA examines in that period. Newer changes, such as the 2026 and 2027 employment reforms, are left out on purpose.</p><p class="muted" style="margin-top:.7rem">The questions are original and unofficial. This app isn’t connected with ACCA. It’s for exam study, not legal advice.</p><p class="small muted" style="margin-top:.7rem">${bank.items.filter(x => !x.text).length} questions, ${bank.items.filter(x => x.text).length} scenarios. Question set ${esc(bank.version)}.</p></section></div>`,
    mount: () => { $('#exam').addEventListener('change', e => { S.set.exam = e.target.value; save(); toast(e.target.value ? 'Exam date saved.' : 'Exam date cleared.'); }); },
  };
}
act.settings = {
  set: b => { const { k, v } = b.dataset; S.set[k] = k === 'theme' ? v : +v; save(); if (k !== 'goal') applyLook(); render({ keep: true }); $(`[data-k=${k}][data-v="${v}"]`)?.focus({ preventScroll: true }); },
  reset: async () => { if (await ask({ title: 'Erase all results?', text: 'Every answer, mock and setting on this phone will be deleted. You can’t undo this unless you have a backup.', yes: 'Erase everything', danger: true })) { wipe(); await flush(); go('welcome', true); } },
  reports: () => {
    const text = S.reports.map(r => `${r.id}: ${r.note || '(no note)'}`).join('\n');
    const d = sheet('Questions you’ve queried', `<textarea readonly id="rep" aria-label="Queried questions" style="min-height:10rem">${esc(text)}</textarea>`, { foot: '<button class="btn soft" data-x="clear">Clear list</button><button class="btn" data-x="copy">Copy</button>' });
    d.addEventListener('click', async e => {
      const x = e.target.closest('[data-x]')?.dataset.x;
      if (x === 'copy') { try { await navigator.clipboard.writeText('LW Practice, questions to check:\n' + text); toast('Copied.'); } catch { $('#rep', d).select(); toast('Select the text and copy it.'); } }
      if (x === 'clear') { S.reports = []; save(); closeSheet(); render({ keep: true }); }
    });
  },
};

export function backup() {
  return {
    tab: 'today', title: 'Back up', full: !S.set.setup,
    top: topbar({ to: S.set.setup ? 'settings' : 'welcome', label: 'Back', title: 'Back up and restore' }),
    html: `<div class="pad"><header class="head"><h1>Back up and restore</h1><p>Your results live only on this phone. Deleting the app deletes them, so save a copy now and then.</p></header>
<button class="btn" data-act="save">Save a backup</button><p class="small muted" style="margin:.7rem 0 1.6rem">${S.backup ? `Last saved ${when(S.backup)}. ` : ''}Choose “Save to Files” to keep it in iCloud Drive.</p>
<button class="btn soft" data-act="pick-file">Restore from a backup</button><input type="file" id="file" accept=".json,application/json" hidden>
<section class="block"><h2>Storage on this phone</h2><p class="muted" id="keep">Checking…</p></section></div>`,
    mount: async () => {
      $('#file').addEventListener('change', async e => {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        const b = readBackup(await f.text());
        if (b.problem === 'newer') return ask({ title: 'This backup needs a newer app', text: 'It was saved by a later version of LW Practice. Close the app, open it again with a connection so it can update, then try once more.', yes: 'OK', no: '' });
        if (b.problem) return ask({ title: 'That file isn’t a backup', text: 'Choose a file whose name starts with “lw-practice-backup”.', yes: 'OK', no: '' });
        const from = b.saved ? `, saved ${new Date(b.saved).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : '';
        if (await ask({ title: 'Replace your results?', text: `The backup has ${plural(b.state.ev.length, 'answer')}${from}. This phone has ${plural(S.ev.length, 'answer')}, which will be replaced.`, yes: 'Restore the backup' })) { restore(b.state); M.refit(S); S.set.setup = true; save(); await flush(); toast('Results restored.'); go('today'); }
      });
      const ok = await protect(), el = $('#keep');
      if (el) el.textContent = storageBroken() ? 'Storage is blocked, so results aren’t being saved.' : ok ? 'Protected. The phone won’t clear your results to free up space.' : 'Working, but the phone may clear it if it runs very low on space. A backup covers you.';
    },
  };
}
act.backup = {
  save: async () => {
    const name = `lw-practice-backup-${M.dayKey()}.json`, file = new File([exportText()], name, { type: 'application/json' });
    const done = () => { S.backup = Date.now(); save(); toast('Backup saved.'); if (here.name === 'backup') render({ keep: true }); };
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); done(); } catch (e) { if (e.name !== 'AbortError') download(file, name, done); } } else download(file, name, done);
  },
  'pick-file': () => $('#file').click(),
};
function download(file, name, done) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); done(); }

/* ---- installing and first run ---- */
let promptEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; });
const steps = () => `<ol class="steps"><li><span>Tap <b>Share</b> ${icon('share')} in Safari. If you can’t see it, tap the <b>•••</b> button first.</span></li><li><span>Scroll down and tap <b>Add to Home Screen</b> ${icon('plus')}</span></li><li><span>Leave <b>Open as Web App</b> on if it’s shown, then tap <b>Add</b>.</span></li><li><span>Open <b>LW Practice</b> from your Home Screen.</span></li></ol><p class="small muted" style="margin-top:.9rem">No Share button? You’re probably inside another app. Open this page in Safari first.</p>`;
export function install() {
  return {
    full: true, title: 'Add to Home Screen',
    top: topbar({ to: S.set.setup ? 'today' : 'welcome', title: 'Add to Home Screen' }),
    html: `<div class="pad"><header class="head"><h1>Add it to your Home Screen</h1><p>It then opens full screen, works without a signal and keeps your results safe. Do this before you start: results saved in Safari don’t move into the Home Screen app.</p></header>${isIOS || !promptEvent ? steps() : '<button class="btn" data-act="prompt">Install</button>'}</div>`,
  };
}
act.install = { prompt: async () => { await promptEvent.prompt(); promptEvent = null; go('today'); } };

export function welcome() {
  const first = isIOS && !installed();
  return {
    full: true, title: 'Welcome', cls: 'welcome',
    html: `<section class="hero pad"><div class="hero-in"><div><h1>Pass LW</h1><p>${bank.items.length} questions and scenarios, four full mocks, and a running list of what you find hardest.</p></div>${sign(1)}</div></section>
<div class="pad">${first ? `<section class="block"><h2>First, add it to your Home Screen</h2><p class="muted">Results saved here in Safari don’t move into the Home Screen app, so do this before you start.</p>${steps()}<div style="text-align:center;margin-top:1rem"><button class="link" data-act="here">Use it in Safari anyway</button></div></section>` : ''}
<div id="setup" ${first ? 'hidden' : ''}><section class="block"><div class="field"><label for="w-exam">When’s your exam?</label>${dateBox('w-exam', S.set.exam, M.dayKey())}</div><div class="field"><span class="lab">How many questions a day?</span><span class="small muted">Thirty takes roughly 45 minutes with explanations.</span><div class="seg" role="radiogroup" aria-label="Questions a day">${[20, 30, 40, 60].map(n => `<button role="radio" data-act="goal" data-v="${n}" aria-checked="${S.set.goal === n}">${n}</button>`).join('')}</div></div></section>
<button class="btn" data-act="begin" style="margin-top:1.4rem">Get started</button><div style="text-align:center;margin-top:.4rem"><button class="link" data-act="go" data-to="backup">Restore from a backup</button></div></div></div>`,
  };
}
act.welcome = {
  here: b => { $('#setup').hidden = false; b.closest('section').remove(); window.scrollTo(0, 0); },
  goal: b => { S.set.goal = +b.dataset.v; $$('[data-act=goal]').forEach(x => x.setAttribute('aria-checked', x === b)); },
  begin: () => { S.set.exam = $('#w-exam').value; S.set.setup = true; save(); protect(); go('today', true); },
};

Object.assign(act.all, {
  notes: b => showNotes(b.dataset.lo),
  flag: b => { const on = M.toggleFlag(S, b.dataset.id); save(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); toast(on ? 'Flagged. Find it under Practise.' : 'Flag removed.'); },
  query: b => query(b.dataset.id),
  facts: async b => (await import('./question.js')).showFacts(bank.byId.get(b.dataset.id)),
});
