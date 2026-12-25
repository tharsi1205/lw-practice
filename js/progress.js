// The Progress screen: estimated mark, weakest topics, the whole syllabus at a glance, and past results.
import { AREAS, bank } from './bank.js';
import { S } from './store.js';
import * as M from './model.js';
import { $, esc, icon, tape, sheet, when, date, plural, emo, topbar } from './ui.js';
import { starters } from './player.js';
import { weakRow } from './parts.js';
import { act, render } from './router.js';

const ORDER = ['strong', 'mid', 'weak', 'begun', 'none'];
let allWeak = false;
export function progress() {
  const est = M.estimate(S), v = M.outcomes(S), sec = M.secure(S), n = M.answered(S), top = topbar({ title: 'Progress' });
  if (!n) return { tab: 'progress', title: 'Progress', top, html: '<div class="pad"><header class="head"><h1>Progress</h1><p>Your weakest topics, estimated mark and mock scores will build up here once you’ve answered some questions.</p></header><button class="btn" data-act="start">Start a session</button></div>' };
  const weak = M.weakest(S, 99), states = Object.fromEntries(ORDER.map(s => [s, 0])), first = M.missedFirst(S);
  for (const o of v.values()) states[M.label(o)]++;
  if (est != null) M.snapshot(S); // so the line ends on the figure above it
  const ago = Object.entries(S.est).sort().filter(([k]) => M.parseDay(k) <= Date.now() - 6.5 * M.DAY).pop(), move = est != null && ago ? est - ago[1] : 0, last = S.mocks.filter(m => m.k !== 'short').pop(), low = last && est >= 50 && M.scoreMock(last).pct < 50;
  const marks = Object.values(S.days).reduce((t, d) => [t[0] + d.m, t[1] + d.x], [0, 0]), share = Math.round(marks[0] / (marks[1] || 1) * 100);
  const estimate = est == null ? `<p class="lab">Estimated mark</p><p class="gap-s">It appears after ${M.ENOUGH} questions. You’ve answered ${n}.</p>${tape(n / M.ENOUGH, `${n} of ${M.ENOUGH} questions`)}`
    : `<p class="lab">${M.rough(S) ? 'Rough estimate' : 'Estimated mark'} if you sat it today</p><p class="huge">${est}<small>%</small></p><p class="gap-s"><b>${est === 50 ? 'On the pass mark' : `${Math.abs(est - 50)} ${est > 50 ? 'above' : 'below'} the pass mark`}</b>${move ? `, ${move > 0 ? 'up' : 'down'} ${Math.abs(move)} ${(n => (n < 9 ? 'in a week' : `in ${n} days`))(Math.round((M.midnight() - M.parseDay(ago[0])) / M.DAY))}` : ''}${low ? `. But Mock ${last.k} was ${M.scoreMock(last).pct}%. Trust the mock more, because in practice you often read the key rules just before the questions.` : M.rough(S) ? '. It firms up once you’ve started about half the topics.' : ''}</p><div class="scale" aria-hidden="true"><i style="--v:${est / 100}"></i><b></b></div>${Object.keys(S.est).length > 1 ? '<div class="chart" id="c-est"></div><p class="tip" id="t-est" aria-live="polite"></p>' : ''}`;
  return {
    tab: 'progress', title: 'Progress', top,
    html: `<div class="pad"><header class="head"><h1>Progress${emo('📈')}</h1></header>
<section class="est">${estimate}</section>
<div class="panel"><p>${plural(n, 'question')} answered, with ${share}% of the marks. ${Math.round(sec * 100)}% of the syllabus secure.${est != null && Math.abs(est - share) > 4 ? ' The estimate can differ from your marks so far, because it goes mostly by your recent answers and mocks.' : ''}</p>
<button class="link" data-act="how">How this is worked out</button></div>
<section class="block"><h2>Weakest topics</h2>${weak.length ? `<p class="small muted gap-b">Recent answers count most, so the order follows your last few.</p><div class="events">${weak.slice(0, allWeak ? 99 : 5).map(weakRow).join('')}</div>${weak.length > 5 ? `<button class="link" data-act="all">${allWeak ? 'Show fewer' : 'Show more'}</button>` : ''}<button class="btn soft gap-s" data-act="weak">Practise the weakest ${Math.min(3, weak.length) === 1 ? 'one' : Math.min(3, weak.length)}</button>` : `<p class="muted">None yet. A topic appears here once you’ve answered at least two questions on it and got some wrong.${first ? ` You got ${plural(first, 'topic')} wrong the first time, and ${first === 1 ? 'it' : 'they'} will come up again.` : ''}</p>`}</section>
<section class="block"><h2>All ${bank.los.length} topics</h2><div class="strips panel">${AREAS.map(a => { const los = bank.area.get(a.id).los.map(l => M.label(v.get(l.id))).sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y)), bad = los.filter(s => s === 'weak').length; return `<button data-act="go" data-to="area-${a.id}"><span class="t">${a.name}</span><span class="w">${bad ? `${bad} weak` : ''}</span><span class="p">${Math.round(M.secure(S, a.id) * 100)}%</span><span class="cells" aria-hidden="true">${los.map(s => `<i class="cell ${s}"></i>`).join('')}</span></button>`; }).join('')}</div><p class="legend">${ORDER.map(s => `<span><i class="cell ${s}"></i>${M.STATE[s]} (${states[s]})</span>`).join('')}</p></section>
<section class="block"><div class="h"><h2>Questions a day</h2><span class="small muted">Goal ${S.set.goal}</span></div><div class="panel"><div class="chart" id="c-days"></div><p class="tip" id="t-days" aria-live="polite"></p></div></section>
${mockScores()}${sessions()}</div>`,
    mount: root => { ro?.disconnect(); ro = new ResizeObserver(() => { estChart(); dayChart(); }); ro.observe(root); },
    unmount: () => { ro?.disconnect(); ro = null; },
  };
}
const mockScores = () => { const full = S.mocks.map((m, i) => ({ m, i })).filter(x => x.m.k !== 'short'); return full.length ? `<section class="block"><h2>Mock scores</h2><div class="areabars panel">${full.map(({ m, i }) => { const p = M.scoreMock(m).pct; return `<button data-act="go" data-to="result-${i}"><span>Mock ${m.k}, ${when(m.t)}</span><span class="p">${p}%</span>${tape(p / 100)}</button>`; }).join('')}</div></section>` : ''; };
function sessions() {
  const row = (s, i) => { const body = `<span class="t">${when(s.t).replace(/^./, c => c.toUpperCase())}</span><span class="s">${esc(s.title)}, ${plural(s.n, 'question')}</span><span class="r">${Math.round(s.marks / s.max * 100)}%${s.res ? icon('next') : ''}</span>`; return s.res ? `<button class="row" data-act="go" data-to="done-${i}">${body}</button>` : `<div class="row">${body}</div>`; };
  return S.sessions.length ? `<section class="block"><h2>Past sessions</h2><div class="rows">${S.sessions.map(row).slice(-8).reverse().join('')}</div></section>` : '';
}
let ro = null;

export function showHow() {
  sheet('How this is worked out', `<div class="how">
<h3>What the labels mean</h3><dl class="defs">
<div><dt><span class="state begun">Just started</span></dt><dd>Only one or two answers so far.</dd></div>
<div><dt><span class="state weak">Weak</span></dt><dd>You get fewer than about half right.</dd></div>
<div><dt><span class="state mid">Getting there</span></dt><dd>Mostly right, but not reliably.</dd></div>
<div><dt><span class="state strong">Strong</span></dt><dd>Four or more answers, and nearly all of the recent ones right.</dd></div></dl>
<p>Recent answers count most, so one good day doesn’t hide an old weakness for long, and one bad day doesn’t stick. An answer you mark as a guess counts for less than half.</p>
<h3>Secure</h3><p>The section sign fills up as topics become strong. A strong topic counts in full, one that’s getting there counts in part, and a weak one counts for nothing. At 100%, all ${bank.los.length} topics are strong.</p>
<h3>Estimated mark</h3><p>What you’d be likely to score if you sat the exam today. It goes by your recent answers and your mock scores, and weighs each area by its size in the exam. For topics you haven’t started, it assumes your usual score on a first try. It starts out rough and is a guide, not a promise.</p>
<h3>When questions come back</h3><p>A question you get wrong is due again after about three days. It may wait a little longer while there are new questions left, because each session keeps most of its room for those. In the last ten days before your exam mistakes come back after a day or two, and get up to half of each session. Each time you get it right, the gap grows: about five days, then a week, then two, then nearly four.</p></div>`);
}
act.progress = { ...starters, how: showHow, all: () => { allWeak = !allWeak; render({ keep: true }); } };

/* ---- charts ---- */
const shortDay = k => date(M.parseDay(k), { day: 'numeric', month: 'short' });
function dayChart() {
  const box = $('#c-days'); if (!box || box.clientWidth < 100) return;
  const W = box.clientWidth, H = 150, L = 30, B = 22, T = 16, days = [...Array(14)].map((_, i) => { const k = M.dayKey(M.midnight(Date.now(), i - 13)); return { k, ...(S.days[k] || { n: 0, m: 0, x: 0 }) }; });
  const goal = S.set.goal, top = Math.max(goal, ...days.map(d => d.n)), step = [5, 10, 20, 25, 50, 100, 200, 500].find(s => top / s <= 4) || 1000, max = Math.ceil(top * 1.08 / step) * step, y = n => T + (H - T - B) * (1 - n / max), bw = (W - L) / 14, w = Math.min(20, bw - 4);
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Questions answered on each of the last 14 days. ${days.filter(d => d.n).map(d => `${shortDay(d.k)}: ${d.n}`).join(', ')}">${[...Array(Math.round(max / step) + 1)].map((_, i) => `<line class="grid" x1="${L}" x2="${W}" y1="${y(i * step)}" y2="${y(i * step)}"/><text x="${L - 6}" y="${y(i * step) + 4}" text-anchor="end">${i * step}</text>`).join('')}
${days.map((d, i) => { const x = L + bw * i + (bw - w) / 2, h = H - B - y(d.n); return d.n ? `<path class="barp" d="M${x} ${H - B}v${-Math.max(h - 3, 1)}q0-3 3-3h${w - 6}q3 0 3 3v${Math.max(h - 3, 1)}z"/>` : ''; }).join('')}
<line class="ref" x1="${L}" x2="${W}" y1="${y(goal)}" y2="${y(goal)}"/>
<text x="${L + bw / 2}" y="${H - 5}" text-anchor="middle">${shortDay(days[0].k)}</text><text x="${W}" y="${H - 5}" text-anchor="end">Today</text>
${days.map((d, i) => `<rect class="hit" data-i="${i}" x="${L + bw * i}" y="0" width="${bw}" height="${H}"/>`).join('')}</svg>`;
  tips(box, $('#t-days'), i => { const d = days[i]; return [`${plural(d.n, 'question')}`, `${i === 13 ? 'today' : shortDay(d.k)}${d.x ? `, ${Math.round(d.m / d.x * 100)}% of the marks` : ''}`]; }, 13);
}
function estChart() {
  const box = $('#c-est'); if (!box || box.clientWidth < 100) return;
  const pts = Object.entries(S.est).sort().map(([k, v]) => ({ k, v, t: M.parseDay(k) })).slice(-60), W = box.clientWidth, H = 170, L = 34, R = 34, B = 22, T = 14, a = pts[0].t, end = pts[pts.length - 1], z = end.t, x = t => L + (W - L - R) * (z === a ? 1 : (t - a) / (z - a));
  const lo = Math.max(0, Math.floor((Math.min(45, ...pts.map(p => p.v)) - 5) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(55, ...pts.map(p => p.v)) + 5) / 10) * 10), step = hi - lo > 50 ? 20 : 10, y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo)), rows = [...Array(Math.floor((hi - lo) / step) + 1)].map((_, i) => lo + i * step);
  box.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Estimated mark over time: ${pts.map(p => `${shortDay(p.k)} ${p.v}%`).join(', ')}"><rect class="fail" x="${L}" y="${y(50)}" width="${W - L - R}" height="${y(lo) - y(50)}"/>${rows.map(v => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
<line class="ref" x1="${L}" x2="${W - R}" y1="${y(50)}" y2="${y(50)}"/><text class="v" x="${W - R - 4}" text-anchor="end" y="${end.v > 50 ? y(50) + 16 : y(50) - 7}">Pass mark</text>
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
