// Pieces of a screen that several screens share.
import { bank } from './bank.js';
import { S } from './store.js';
import * as M from './model.js';
import { $, esc, icon, say } from './ui.js';

/* ---- law words that can be tapped for their meaning ---- */
let finder = null, forms = null;
function prepare() {
  forms = new Map();
  bank.words.forEach((w, i) => [w.t, ...(w.also || [])].forEach(f => forms.set(f.toLowerCase(), i)));
  finder = forms.size ? new RegExp(`\\b(?:${[...forms.keys()].sort((a, b) => b.length - a.length).map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi') : /(?!)/g;
}
/** Text as HTML, with each law word tappable the first time it comes up. Pass the same set to blocks that belong together. */
export function linked(text, seen = new Set()) {
  if (!finder) prepare();
  return esc(text).replace(finder, m => {
    const i = forms.get(m.toLowerCase());
    if (seen.has(i)) return m;
    seen.add(i);
    return `<button class="term" data-act="term" data-w="${i}" aria-expanded="false">${m}</button>`;
  });
}
/** Show or hide the meaning of a word, right under the sentence it is in. */
export function toggleTerm(b) {
  const w = bank.words[+b.dataset.w], block = b.closest('p, li, dd, small, div'), old = $(`.def[data-w="${b.dataset.w}"]`, block);
  b.setAttribute('aria-expanded', !old);
  if (old) return old.remove();
  const d = document.createElement('span');
  d.className = 'def';
  d.dataset.w = b.dataset.w;
  d.innerHTML = `<b>${esc(w.t)}</b> ${esc(w.d)}`;
  block.append(d);
  say(`${w.t}: ${w.d}`);
}

/* ---- topics ---- */
export const stateTag = o => `<span class="state ${M.label(o)}">${M.STATE[M.label(o)]}</span>`;
/** The last few answers on a topic, oldest first. */
export const dots = o => `<span class="dots" role="img" aria-label="Latest answers, oldest first: ${o.run.map(ok => (ok ? 'right' : 'wrong')).join(', ')}">${o.run.map(ok => `<i class="${ok ? 'yes' : 'no'}"></i>`).join('')}</span>`;
export const weakRow = o => `<button class="row" data-act="go" data-to="point-${o.id}"><span class="t">${esc(bank.lo.get(o.id).title)}</span><span class="s">${o.right} of ${o.n} right</span><span class="r">${dots(o)}${icon('next')}</span></button>`;
export function topicRow(o) {
  const n = bank.byLo.get(o.id).filter(x => !x.mock || M.mockDone(S, x.mock)).length;
  return `<button class="row" data-act="go" data-to="point-${o.id}"><span class="t">${esc(bank.lo.get(o.id).title)}</span><span class="s">${o.n ? `${o.right} of ${o.n} right` : `${n} questions`}</span><span class="r">${o.n ? stateTag(o) : ''}${icon('next')}</span></button>`;
}

/* ---- the daily goal ---- */
/** Today's count against the goal, with the last seven days. added: how many of today's were just done, so the bar can grow by them. */
export function goalBlock(added = 0, extra = '') {
  const goal = S.set.goal, day = S.days[M.dayKey()]?.n || 0, met = day >= goal, run = M.streak(S), first = M.midnight(S.created);
  const week = [...Array(7)].map((_, i) => { const t = M.midnight(Date.now(), i - 6), n = S.days[M.dayKey(t)]?.n || 0, d = new Date(t); return { n, off: t < first && !n, d: d.toLocaleDateString('en-GB', { weekday: 'narrow' }), full: d.toLocaleDateString('en-GB', { weekday: 'long' }), now: i === 6 }; });
  const v = n => Math.min(1, n / goal).toFixed(2);
  return `<section class="block"><div class="h"><h2>${met ? 'Daily goal reached' : 'Daily goal'}</h2>${run > 1 ? `<span class="small muted">${run} days in a row</span>` : ''}</div><div class="goal"><p class="big">${day}<small> of ${goal}</small></p><div class="week" role="img" aria-label="Questions in the last seven days: ${week.map(w => `${w.full} ${w.n}`).join(', ')}">${week.map(w => `<div class="${w.now ? 'now' : ''}"><div class="col ${w.off ? 'off' : ''}"><i style="--v:${v(w.n)};--from:${v(w.now ? Math.max(0, w.n - added) : w.n)}"></i></div>${w.d}</div>`).join('')}</div></div>${extra}</section>`;
}

/** The button that flags a question to come back to. */
export const flagButton = (on, id = '') => `<button class="iconbtn flag ${on ? 'on' : ''}" data-act="flag" data-id="${id}" aria-label="Flag this question" aria-pressed="${!!on}">${icon('flag')}</button>`;
export const setFlag = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
