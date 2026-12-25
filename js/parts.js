// Pieces of a screen that several screens share.
import { bank } from './bank.js';
import { S } from './store.js';
import * as M from './model.js';
import { $, esc, icon, say, hush } from './ui.js';

/* ---- law words that can be tapped for their meaning ---- */
let finder = null, forms = null;
function prepare() {
  forms = new Map();
  bank.words.forEach((w, i) => {
    [w.t, ...(w.also || [])].forEach(f => forms.set(f.toLowerCase(), i));
    w.not?.forEach(f => forms.set(f, -1)); // the same letters with another meaning, such as 'in charge'
  });
  // Not when the word is part of a name, such as the Insolvency Act 1986 or the Crown Court.
  finder = forms.size ? new RegExp(`\\b(?:${[...forms.keys()].sort((a, b) => b.length - a.length).map(f => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b(?!\\)? (?:Act|Court)\\b)`, 'gi') : /(?!)/g;
}
/** Text as HTML, with each law word tappable the first time it comes up. Pass the same set to blocks that belong together.
    lo: the topic the text is about. Some words have an everyday meaning too, so they are only tappable in their own topics. */
export function linked(text, seen, lo) {
  if (!finder) prepare();
  return esc(text).replace(finder, m => {
    const i = forms.get(m.toLowerCase());
    if (i < 0 || seen.has(i) || bank.words[i].in?.every(p => !lo.startsWith(p))) return m;
    seen.add(i);
    // Not a <button>: that would make a box of its own and push the lines of text apart.
    return `<span class="term" role="button" tabindex="0" data-act="term" data-w="${i}" aria-expanded="false">${m}</span>`;
  });
}
/** Show or hide the meaning of a word, right under the sentence it is in. */
export function toggleTerm(b) {
  const w = bank.words[+b.dataset.w], block = b.closest('p, li, dd, small, div'), old = $(`.def[data-w="${b.dataset.w}"]`, block);
  b.setAttribute('aria-expanded', !old);
  hush(300); // a double tap opens it once
  if (old) return old.remove();
  const d = document.createElement('span');
  d.className = 'def';
  d.dataset.w = b.dataset.w;
  d.innerHTML = `<b>${esc(w.t)}</b> ${esc(w.d)}`;
  block.append(d);
  say(`${w.t}: ${w.d}`);
}

/** The law words that a comparison uses, with their meanings. They are listed because an iPhone doesn't let a word inside a table be tapped. */
export function wordsIn({ los, cols = [], rows, note = '' }) {
  if (!finder) prepare();
  const found = new Set();
  for (const [m] of [...rows.flat(), note].join('\n').matchAll(finder)) {
    const i = forms.get(m.toLowerCase()), w = bank.words[i];
    // Not the things being compared: the comparison itself says what they are.
    if (w && !cols.some(c => forms.get(c.toLowerCase()) === i) && (!w.in || w.in.some(p => los.some(l => l.startsWith(p))))) found.add(i);
  }
  return [...found].sort((a, b) => a - b).map(i => bank.words[i]);
}

/* ---- sums ---- */
/** A sum, line by line. A line is [label, amount]; a total has a third value; a heading is a label by itself. */
export const ledger = rows => `<table class="ledger" aria-label="Working"><tbody>${rows.map(([k, v, total]) => (v ? `<tr${total ? ' class="total"' : ''}><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>` : `<tr class="k"><th colspan="2" scope="rowgroup">${esc(k)}</th></tr>`)).join('')}</tbody></table>`;

/* ---- comparisons ---- */
const ALL = { 2: 'Both', 3: 'All three', 4: 'All four' };
/** One comparison as HTML. Two things fit next to each other on a phone. More than two are listed under each point,
    where equal answers share a line. Without columns it is a numbered order, or a list of figures and their rules. */
export function versus({ cols = [], rows, steps, note }, h = 'h3') {
  const cells = vals => { const m = new Map(); vals.forEach((v, i) => m.set(v, [...(m.get(v) || []), cols[i]])); return [...m]; };
  const body = steps ? `<ol class="ladder">${rows.map(([k, v]) => `<li><b>${esc(k)}</b>${esc(v)}</li>`).join('')}</ol>`
    : !cols.length ? `<div class="sizer"><dl class="same">${rows.map(([k, ...v]) => `<div><dt>${esc(k.replace(/(\d) /g, '$1\u00a0'))}</dt>${v.map(x => `<dd>${esc(x)}</dd>`).join('')}</div>`).join('')}</dl></div>`
      : cols.length === 2 ? `<table class="versus"><thead><tr>${cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(([k, a, b]) => `<tr class="k"><th scope="rowgroup" colspan="2">${esc(k)}</th></tr><tr>${a === b ? `<td colspan="2">${ALL[2]}: ${esc(a[0].toLowerCase() + a.slice(1))}</td>` : `<td>${esc(a)}</td><td>${esc(b)}</td>`}</tr>`).join('')}</tbody></table>`
        : rows.map(([k, ...vals]) => `<div class="versus-many"><${h}>${esc(k)}</${h}><dl>${cells(vals).map(([v, who]) => `<div><dt>${who.length === cols.length ? ALL[who.length] : who.map(esc).join(', ')}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`).join('');
  return body + (note ? `<p class="keep"><b>Remember</b> ${esc(note)}</p>` : '');
}
/** The same words, folded away under the comparison. */
export function wordsFold(x) {
  const list = wordsIn(x);
  return list.length ? fold('What the words mean', `<dl class="defs">${list.map(w => `<div>${wordHTML(w)}</div>`).join('')}</dl>`) : '';
}
export const fold = (name, body) => `<details class="fold"><summary>${icon('next')}<span>${name}</span></summary><div>${body}</div></details>`;
export const wordHTML = w => `<dt>${esc(w.t)}</dt><dd>${esc(w.d)}</dd>`;

/* ---- the student's own note on a topic ---- */
export const ownNote = lo => S.notes[lo]?.x || '';
export const noteHTML = (lo, after = '') => (ownNote(lo) ? `<div class="keep own"><b>Your note</b><p>${esc(ownNote(lo))}</p>${after}</div>` : '');

/* ---- topics ---- */
const CHEER = { strong: '<span aria-hidden="true"> 👏</span>' };
export const stateTag = o => `<span class="state ${M.label(o)}">${M.STATE[M.label(o)]}${CHEER[M.label(o)] || ''}</span>`;
/** The last few answers on a topic, oldest first. */
export const dots = o => `<span class="dots" role="img" aria-label="Latest answers, oldest first: ${o.run.map(ok => (ok ? 'right' : 'wrong')).join(', ')}">${o.run.map(ok => `<i class="${ok ? 'yes' : 'no'}"></i>`).join('')}</span>`;
export const weakRow = o => `<button class="row event" data-area="${o.id[0]}" data-act="go" data-to="point-${o.id}"><span class="s">${icon(o.id[0])}${esc(bank.area.get(o.id[0]).name)}</span><span class="r">${dots(o)}</span><span class="t">${esc(bank.lo.get(o.id).title)}<small>${o.right} of ${o.n} right</small></span></button>`;
export function topicRow(o) {
  const n = bank.byLo.get(o.id).filter(x => !x.mock || M.mockDone(S, x.mock)).length;
  return `<button class="row step ${M.label(o)}" data-act="go" data-to="point-${o.id}"><span class="t">${esc(bank.lo.get(o.id).title)}</span><span class="s">${o.n ? `${o.right} of ${o.n} right` : `${n} questions`}</span><span class="r">${o.n ? stateTag(o) : ''}${icon('next')}</span></button>`;
}

/* ---- the daily goal ---- */
/** Today's count against the goal, with the last seven days. added: how many of today's were just done, so the bar can grow by them. */
export function goalBlock(added = 0, extra = '') {
  const goal = S.set.goal, day = S.days[M.dayKey()]?.n || 0, met = day >= goal, run = M.streak(S), first = M.midnight(S.created);
  const week = [...Array(7)].map((_, i) => { const t = M.midnight(Date.now(), i - 6), n = S.days[M.dayKey(t)]?.n || 0, d = new Date(t); return { n, off: t < first && !n, d: d.toLocaleDateString('en-GB', { weekday: 'narrow' }), full: d.toLocaleDateString('en-GB', { weekday: 'long' }), now: i === 6 }; });
  const v = n => Math.min(1, n / goal).toFixed(2);
  return `<section class="block goal-tile"><div class="h"><h2>${met ? 'Daily goal reached<span aria-hidden="true"> 🎉</span>' : 'Daily goal'}</h2>${run > 1 ? `<span class="small muted">${run} days in a row</span>` : ''}</div><div class="goal"><p class="big">${day}<small> of ${goal}</small></p><div class="week" role="img" aria-label="Questions in the last seven days: ${week.map(w => `${w.full} ${w.n}`).join(', ')}">${week.map(w => `<div class="${w.now ? 'now' : ''}"><div class="col ${w.off ? 'off' : ''}"><i style="--v:${v(w.n)};--from:${v(w.now ? Math.max(0, w.n - added) : w.n)}"></i></div>${w.d}</div>`).join('')}</div></div>${extra}</section>`;
}

/** The button that flags a question to come back to. */
export const flagButton = (on, id = '') => `<button class="iconbtn flag ${on ? 'on' : ''}" data-act="flag" data-id="${id}" aria-label="Flag this question" aria-pressed="${!!on}">${icon('flag')}</button>`;
export const setFlag = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
