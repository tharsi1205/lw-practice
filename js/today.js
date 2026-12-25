// The Today screen: what to do next, the daily goal and the weakest topics.
import { AREAS, bank } from './bank.js';
import { S, save, storageBroken } from './store.js';
import * as M from './model.js';
import { $$, esc, icon, sign, emo, sheet, closeSheet, plural, topbar, about, date, longDay, isIOS, installed } from './ui.js';
import { sessionSize, dailyPlan, starters } from './player.js';
import { goalBlock, weakRow } from './parts.js';
import { examRow, lastLook, realScreens } from './exam.js';
import { deal } from './revise.js';
import { showHow } from './progress.js';
import { act, render, here } from './router.js';

const row = (what, title, sub, right) => `<button class="row" ${what}><span class="t">${title}</span><span class="s">${sub}</span><span class="r">${right}${icon('next')}</span></button>`;
const to = place => `data-act="go" data-to="${place}"`;
const card = (where, mark, title, sub) => `<button class="resume" ${to(where)}>${icon(mark)}<span><b>${title}</b><span class="small muted">${sub}</span></span>${icon('next')}</button>`;

export function today() {
  if (!S.set.setup) return { redirect: 'welcome' };
  const left = M.daysTo(S.set.exam), near = left != null && left >= 0 && left <= 3, sec = M.secure(S), was = S.seen ?? 0, done = M.answered(S), est = M.estimate(S);
  S.seen = sec;
  const short = near || !done ? '' : spare();
  const count = left == null ? `<button class="unit" ${to('settings')}>Set your exam date</button>`
    : left > 0 ? `<span class="num">${left}</span><span class="unit">${left === 1 ? 'day' : 'days'} to go</span>`
      : left === 0 ? '<span class="num word">It’s today</span><span class="unit">Good luck</span>' : '<span class="num word">Exam done</span>';
  return {
    tab: 'today', title: 'Today',
    top: topbar({ lead: `<span class="date">${longDay(Date.now())}</span>`, right: `<button class="iconbtn" ${to('settings')} aria-label="Settings">${icon('settings')}</button>` }),
    html: `<section class="hero pad"><header class="head"><h1>Today${emo('⚖️')}</h1></header><div class="bento"><div class="stat yellow">${icon('today')}<div>${count}</div></div><button class="signed stat violet" data-act="how" aria-label="${Math.round(sec * 100)}% of the syllabus secure. How this is worked out">${sign(sec, '', was)}<span class="sign-cap"><b>${Math.round(sec * 100)}% secure</b>of the syllabus</span></button><div class="go-card">${main(left, done)}</div><div class="stat sky wide"><p class="facts-line">${standing(left, done)}</p>${est == null || left <= 0 && left != null ? '' : `<div class="scale" aria-hidden="true"><i style="--v:${est / 100}"></i><b></b></div>`}</div></div></section>
<div class="pad">
${storageBroken() ? '<p class="warn gap-t"><b>Results aren’t being saved.</b> This phone is blocking storage. Turn off Private Browsing, or free up some space.</p>' : ''}
${isIOS && !installed() ? card('install', 'plus', 'Add it to your Home Screen first', 'Results saved here don’t move across later.') : ''}
${S.mock ? card(`mock-${S.mock.k}`, 'mocks', `${S.mock.k === 'short' ? 'Short test' : `Mock ${S.mock.k}`} in progress`, 'The clock is stopped.') : goOver() + mockDue()}
${near ? before(left) : ''}
${left === 0 ? '' : goalBlock(0, ahead())}
${short}
${weakBlock(done)}
${waiting(done, !short)}
</div>`,
  };
}
/** One line under the days: how things stand. */
function standing(left, done) {
  const est = M.estimate(S);
  if (left != null && left < 0) return `<b>${plural(done, 'question')}</b><br>and ${plural(S.mocks.length, 'mock')} on the way here.`;
  if (left === 0) return '<b>Never leave a blank.</b><br>A wrong answer costs nothing.';
  const sat = justSat(); // a mock is worth more than any estimate, so for a few days it goes first
  if (sat) return `<b>Mock ${sat.m.k}: ${sat.pct}%</b><br>${est == null ? '' : `Counting your practice too, you’re at about ${est}%. `}The pass mark is 50%.`;
  if (est == null) return `<b>${done} of ${M.ENOUGH} questions</b><br>towards your first estimated mark.`;
  if (!M.rough(S)) return `<b>${est}% if you sat it today</b><br>The pass mark is 50%.`;
  return `<b>Roughly ${est}% if you sat it today</b><br>Based on ${M.met(S)} of ${bank.los.length} topics so far. The pass mark is 50%.`;
}
/** The one main button, and a line about it. */
function main(left, done) {
  const cur = S.cur, ring = what => `<button class="ring" ${what} tabindex="-1" aria-hidden="true">${icon('play')}</button>`, btn = (what, text, title = 'Your daily session') => `<h2>${title}</h2>${ring(what)}<button class="btn" ${what}>${text}</button>`;
  if (cur) { const n = cur.res.filter(Boolean).length; return `${btn(to('play'), `Carry on${n ? `, ${n} of ${cur.ids.length} done` : ''}`, 'Pick up where you left off')}<p class="mix">${esc(cur.title)}. <button data-act="start">Start a new one instead</button></p>`; }
  if (left === 0) return `${btn(to('figures'), 'Look over the figures', 'One last look')}<p class="mix">Nothing new today. You’ve answered ${plural(done, 'question')} for this.</p>`;
  if (left != null && left < 0) return `${btn(to('settings'), 'Set a new exam date', 'What’s next?')}<p class="mix"><button data-act="start">Keep practising</button></p>`;
  const p = dailyPlan(), day = S.days[M.dayKey()]?.n || 0, togo = S.set.goal - day, n = p.ids.length;
  const parts = [p.count.weak && `${p.count.weak} on weak topics`, p.count.review && `${p.count.review} to review`, p.count.fresh && `${p.count.fresh} new`].filter(Boolean), f = S.set.focus;
  const from = f.length === 1 ? `, mostly on ${bank.area.get(f[0]).name}` : f.length ? `, mostly on your ${f.length} areas` : '';
  return `${btn('data-act="start"', togo <= 0 ? 'Do another session' : day ? `Do ${n} more${n >= togo ? ' to reach your goal' : ''}` : 'Start your daily session')}<p class="mix"><b>${plural(n, 'question')}, ${about(p.minutes)}</b> <button data-act="tune">Change</button><br>${parts.length > 1 ? parts.join(', ') : p.count.fresh ? 'All new' : 'All seen before'}${p.count.fresh ? from : ''}</p>`;
}
/** The last full mock, for three days after it. */
function justSat() {
  const i = S.mocks.findLastIndex(m => m.k !== 'short'), m = S.mocks[i];
  return m && M.midnight(m.t, 3) > Date.now() ? { m, i, ...M.scoreMock(m) } : null;
}
/** Going over a mock teaches more than anything else on this page, so it stays near the top until it's done. */
function goOver() {
  const sat = justSat(), wrong = sat && sat.m.ids.length - sat.right;
  return !wrong || sat.m.over ? '' : card(`result-${sat.i}`, 'mocks', `Go over Mock ${sat.m.k}`, `${plural(wrong, 'mistake')}, while you still remember why you chose each answer.`);
}
/** The next mock, on its day and on the two days before, because it takes two free hours. */
function mockDue() {
  const m = M.mockDates(S)[0], away = m && Math.round((m.t - M.midnight()) / M.DAY);
  return !m || away > 2 ? '' : m.due ? card(`mock-${m.k}`, 'mocks', `Time for Mock ${m.k}`, S.mocks.some(x => x.k !== 'short') ? '100 marks, and two hours in one go.' : 'Two hours in one go. You don’t need to feel ready. It shows what to study next.')
    : card(`mock-${m.k}`, 'mocks', `Mock ${m.k} is best sat ${away === 1 ? 'tomorrow' : `on ${longDay(m.t)}`}`, 'Keep two hours free for it.');
}
const before = left => `<section class="block"><h2>${left ? 'Before the exam' : 'A last look'}</h2><p class="muted">What’s easiest to forget, and easiest to put back.</p><div class="rows gap-t">${examRow()}${lastLook()}</div></section>`;
function weakBlock(done) {
  const weak = M.weakest(S, 3), first = M.missedFirst(S);
  const none = !done ? 'Answer some questions, and the topics you find hardest will show up here.'
    : first ? `It takes two answers on a topic to call it weak. You got ${plural(first, 'topic')} wrong the first time, and ${first === 1 ? 'it' : 'they'} will come up again.` : 'Nothing stands out so far.';
  return `<section class="block"><div class="h"><h2>Weakest topics</h2>${weak.length ? `<button class="link" ${to('progress')}>See all</button>` : ''}</div>${weak.length ? `<div class="events">${weak.map(weakRow).join('')}</div><button class="btn soft gap-t" data-act="weak">Practise ${weak.length > 1 ? `these ${weak.length}` : 'this one'}</button>` : `<p class="muted">${none}</p>`}</section>`;
}
function waiting(done, deck) {
  const wrong = M.mistakes(S).length, fl = M.flagged(S).length, cards = M.cardsDue(S).length, save = done >= 100 && Date.now() - S.backup > 7 * M.DAY;
  const full = S.mocks.filter(m => m.k !== 'short').length;
  const rows = [
    save && row(to('backup'), 'Save a backup', S.backup ? 'Your last one is over a week old' : `Your ${plural(done, 'answer')} are only on this phone`, ''),
    wrong && row('data-act="mistakes"', 'Mistakes to clear', 'They also come back a few at a time', wrong),
    cards && deck && row(to('cards'), 'Flashcards due', 'Words, figures and cases', cards),
    fl && row('data-act="flags"', 'Flagged', 'Questions you flagged', fl),
    full === 1 && row('data-act="screens"', 'See the real exam screens', 'ACCA’s specimen exam, on a computer', ''),
  ].filter(Boolean);
  return rows.length ? `<section class="block"><h2>Also waiting</h2><div class="rows">${rows.join('')}</div></section>` : '';
}
/** Short jobs: for a spare five minutes, and once the day's goal is reached. */
function spare() {
  if (S.cur) return '';
  const v = M.outcomes(S), met = (S.days[M.dayKey()]?.n || 0) >= S.set.goal, x = mixedUp(v), due = M.cardsDue(S).length;
  // Figures only once there are enough of them from topics that have been started: a figure without its topic means nothing.
  const figs = !met && !due && M.cardPool({ kind: 'n' }).filter(c => v.get(c.lo).n).length >= 15;
  const next = [...new Set(dailyPlan().ids.flatMap(id => bank.byId.get(id).los))].filter(l => !v.get(l).n).slice(0, met && !x ? 2 : 1);
  const rows = (figs ? row('data-act="figs"', 'Fifteen figures', 'Time limits, majorities and amounts, as flashcards', '') : row('data-act="fifteen"', 'Fifteen flashcards', due ? `${due} you’ve seen before ${due === 1 ? 'is' : 'are'} due again` : 'Words, figures and cases. About four minutes', ''))
    + next.map(l => row(to(`point-${l}`), esc(bank.lo.get(l).title), 'Coming up next. Read its key rules', '')).join('')
    + (x ? row(to(`side-${x.id}`), esc(x.title), 'Easy to mix up. See them side by side', '') : '');
  return `<section class="block"><h2>${met ? 'More time today?' : 'Only five minutes?'}</h2><p class="muted">${met ? 'You’ve reached your goal. Do another session if you feel fresh, or something lighter.' : 'Something short that fits in a break.'}</p><div class="rows gap-t">${rows}</div></section>`;
}
/** A comparison that touches what went wrong in the last two days, or else what has been started. A different one each day. */
function mixedUp(v) {
  const missed = new Set(S.ev.filter(e => !e[3] && e[0] > Date.now() - 2 * M.DAY).map(e => bank.byId.get(e[1])?.parts[e[2]]?.lo));
  const on = f => bank.sides.filter(x => !x.all && x.los.some(f)), day = x => M.hash(M.dayKey() + x.id);
  return [on(l => missed.has(l)), on(l => v.get(l).n)].find(list => list.length)?.sort((a, b) => day(a) - day(b))[0];
}
/** One line on whether the daily goal gets through everything before the exam. */
function ahead() {
  const o = M.outlook(S);
  if (!o) return '';
  const text = !o.unseen ? 'You’ve now seen every practice question. Reviews and mocks will do the rest.'
    : o.ready ? `At ${S.set.goal} a day you’ll have seen every practice question by about ${date(o.ready)}.`
      : o.reach >= o.total * .95 ? `At ${S.set.goal} a day you’ll have seen nearly every practice question before your exam.`
      : `At ${S.set.goal} a day you’ll see about ${o.reach} of the ${o.total} practice questions before your exam.${o.better ? ` ${o.better} a day would cover them all.` : ''}`;
  return `<p class="small muted gap-t">${text}${o.better && !o.ready && o.reach < o.total * .95 ? ` <button class="inline" ${to('settings')}>Change goal</button>` : ''}</p>`;
}

act.today = { ...starters, how: showHow, tune, fifteen: () => deal({}, 'Flashcards'), figs: () => deal({ kind: 'n' }, 'Figures'), screens: () => sheet('The real exam screens', realScreens()) };

/** What to study now, as chips. None chosen means the whole syllabus. */
export const focusChips = () => `<div class="chips"><button class="chip" data-focus="" aria-pressed="${!S.set.focus.length}">Whole syllabus</button>${AREAS.map(a => `<button class="chip" data-focus="${a.id}" aria-pressed="${S.set.focus.includes(a.id)}">${a.name}</button>`).join('')}</div>`;
export function tapFocus(b) {
  const id = b.dataset.focus, f = S.set.focus;
  S.set.focus = !id ? [] : f.includes(id) ? f.filter(x => x !== id) : [...f, id].sort();
  $$('[data-focus]', b.parentElement).forEach(x => x.setAttribute('aria-pressed', x.dataset.focus ? S.set.focus.includes(x.dataset.focus) : !S.set.focus.length));
  save();
}
export function tune() {
  const from = here.name;
  const d = sheet('Your daily session', `<h3>How many questions at a time?</h3><div class="seg">${[10, 20, 30].map(n => `<button data-size="${n}" aria-pressed="${n === sessionSize()}">${n}</button>`).join('')}</div><h3 class="gap-t">What are you studying now?</h3><p class="small muted gap-b">Pick an area and most new questions will come from it. The rest go over topics you’ve already started.</p>${focusChips()}`, { foot: '<button class="btn" data-x="ok">Done</button>', onClose: () => { if (here.name === from) render({ keep: true }); } });
  d.addEventListener('click', e => {
    const n = e.target.closest('[data-size]'), f = e.target.closest('[data-focus]');
    if (n) { S.set.size20 = +n.dataset.size; $$('[data-size]', d).forEach(b => b.setAttribute('aria-pressed', b === n)); save(); }
    if (f) tapFocus(f);
    if (e.target.closest('[data-x]')) closeSheet();
  });
}
