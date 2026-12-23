// Draws a question (or a whole scenario) and keeps its answer controls in step with the answer.
// ans is one entry per part: chosen option indexes, or one value per statement.
import { bank } from './bank.js';
import { isAnswered, isRight, isScenario, optionOrder } from './model.js';
import { $, $$, esc, icon, paras, sheet, closeSheet, toast } from './ui.js';

const words = ['no', 'one', 'two', 'three', 'four'];
export const marksText = n => `${n} mark${n === 1 ? '' : 's'}`;

/** live: the verdict is shown in the bar below, so a single question's card is headed “Why”. */
export function itemHTML(item, { ans = [], seed = '', show = false, live = false } = {}) {
  const scene = isScenario(item);
  return (scene ? `<section class="facts" id="facts"><h2>${esc(item.title)}</h2>${paras(item.text)}</section>` : '')
    + item.parts.map((p, i) => partHTML(item, i, ans[i], seed, show, scene, live && item.parts.length === 1)).join('');
}

function partHTML(item, i, a, seed, show, scene, why) {
  const p = item.parts[i];
  const head = scene ? `<h3 class="part-h"><span>Task ${i + 1} of ${item.parts.length}</span><span>${marksText(p.m)}</span></h3>` : '';
  const hint = p.t === 'multi' ? `<p class="hint">Choose ${words[p.a.length]}.</p>` : p.t === 'match' && !show ? '<p class="hint">Tap each line to choose its match.</p>' : '';
  return `<section class="part${i ? '' : scene ? ' first' : ''}" data-part="${i}" id="part-${i}">${head}<div class="stem" id="stem-${i}">${paras(p.q)}</div>${hint}${p.t === 'mcq' || p.t === 'multi' ? options(item, i, a, seed, show) : statements(item, i, a, seed, show)}${show ? feedback(p, a, why) : ''}</section>`;
}

function options(item, i, a = [], seed, show) {
  const p = item.parts[i], multi = p.t === 'multi';
  return `<div class="opts" role="${multi ? 'group' : 'radiogroup'}" aria-labelledby="stem-${i}">` + optionOrder(item, i, seed).map(k => {
    const sel = (a || []).includes(k), good = p.a.includes(k);
    let cls = `opt${multi ? ' box' : ''}${sel ? ' sel' : ''}`, tag = '', why = '', mark = 'tick';
    if (show) {
      cls = `opt${multi ? ' box' : ''}${good ? ' good' : sel ? ' bad' : ''}`;
      tag = good ? `<span class="tag">${sel ? 'Correct, your answer' : 'Correct answer'}</span>` : sel ? '<span class="tag">Your answer</span>' : '';
      if (!good && sel) mark = 'cross';
      if (!good && p.w[k]) why = `<small>${esc(p.w[k])}</small>`;
    }
    return `<button class="${cls}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${sel}" ${show ? 'aria-disabled="true"' : `data-act="pick" data-p="${i}" data-k="${k}"`}><span class="dot">${icon(mark)}</span><span>${tag}${esc(p.o[k])}${why}</span></button>`;
  }).join('') + '</div>';
}

const valueText = (p, v) => (p.t === 'tf' ? (v ? 'True' : 'False') : p.o[v]);
function statements(item, i, a = [], seed, show) {
  const p = item.parts[i];
  return '<div class="lines">' + p.s.map((s, k) => {
    const v = a?.[k] ?? null;
    let ctl;
    if (show) {
      const ok = v === s.v;
      const said = v == null ? 'You left this blank.' : ok ? '' : `You said ${p.t === 'tf' ? valueText(p, v).toLowerCase() : '“' + valueText(p, v) + '”'}.`;
      ctl = `<div class="verdict ${ok ? 'good' : 'bad'}">${icon(ok ? 'tick' : 'cross')}<div><b>${esc(valueText(p, s.v))}</b>${said ? ' <span class="muted">' + esc(said) + '</span>' : ''}${p.w[k] ? `<small>${esc(p.w[k])}</small>` : ''}</div></div>`;
    } else if (p.t === 'tf') {
      ctl = `<div class="seg" role="radiogroup" aria-labelledby="s-${i}-${k}">${[true, false].map(b => `<button role="radio" aria-checked="${v === b}" class="${v === b ? 'sel' : ''}" data-act="say" data-p="${i}" data-k="${k}" data-v="${b ? 1 : 0}">${b ? 'True' : 'False'}</button>`).join('')}</div>`;
    } else {
      ctl = `<button class="pick${v == null ? '' : ' set'}" data-act="match" data-p="${i}" data-k="${k}" aria-haspopup="dialog" aria-describedby="s-${i}-${k}"><span>${v == null ? 'Choose' : esc(p.o[v])}</span>${icon('down')}</button>`;
    }
    return `<div class="line"><p id="s-${i}-${k}">${esc(s.x)}</p>${ctl}</div>`;
  }).join('') + '</div>';
}

function feedback(p, a, why) {
  const ok = isRight(p, a), blank = !isAnswered(p, a);
  const lo = bank.lo.get(p.lo);
  const head = why ? '<h2 class="fb-h plain">Why</h2>' : `<p class="fb-h">${icon(ok ? 'tick' : 'cross')}<span>${ok ? 'Correct' : blank ? 'Not answered' : 'Not this time'}</span></p>`;
  return `<div class="fb ${ok ? 'ok' : 'no'}" data-fb tabindex="-1">${head}${paras(p.e)}${lo ? `<button class="link" data-act="notes" data-lo="${p.lo}">${icon('book')}Key rules: ${esc(lo.title)}</button>` : ''}</div>`;
}

/* ---- answering ---- */
/** Applies a tap to ans and to the page. Returns true if the answer changed. */
export function answerTap(btn, item, ans, seed, changed) {
  const i = +btn.dataset.p, k = +btn.dataset.k, p = item.parts[i], act = btn.dataset.act;
  const root = btn.closest('.part');
  if (act === 'pick') {
    let a = ans[i] || [];
    if (p.t === 'mcq') a = [k];
    else if (a.includes(k)) a = a.filter(x => x !== k);
    else if (a.length >= p.a.length) { toast(`Choose ${words[p.a.length]}. Tap one of your answers to undo it first.`); return; }
    else a = [...a, k];
    ans[i] = a;
    $$('.opt', root).forEach(b => { const on = a.includes(+b.dataset.k); b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); });
    changed();
  } else if (act === 'say') {
    const a = ans[i] || p.s.map(() => null);
    a[k] = btn.dataset.v === '1'; ans[i] = a;
    $$('button', btn.parentElement).forEach(b => { const on = b === btn; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); });
    changed();
  } else if (act === 'match') {
    const a = ans[i] || p.s.map(() => null);
    const d = sheet('Choose a match', `<p class="muted" style="margin-bottom:.4rem">${esc(p.s[k].x)}</p><div role="radiogroup" aria-label="Matches">${optionOrder(item, i, seed).map(o => `<button class="choice" role="radio" aria-checked="${a[k] === o}" data-o="${o}"><span>${esc(p.o[o])}</span>${icon('tick')}</button>`).join('')}</div>`);
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-o]');
      if (!b) return;
      a[k] = +b.dataset.o; ans[i] = a;
      btn.classList.add('set'); $('span', btn).textContent = p.o[a[k]];
      closeSheet(); btn.focus({ preventScroll: true }); changed();
    });
  }
}

/* ---- key rules for one outcome ---- */
export function notesHTML(l) {
  return `<div class="note"><ul class="rules">${l.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
    + (l.numbers.length ? `<h3>Figures to know</h3><dl class="figs">${l.numbers.map(n => `<div><dt>${esc(n.k)}</dt><dd>${esc(n.v)}</dd></div>`).join('')}</dl>` : '')
    + (l.cases.length ? `<h3>Cases</h3><dl class="cases">${l.cases.map(c => `<div><dt>${esc(c.n)}</dt><dd>${esc(c.r)}</dd><dd class="f">${esc(c.f)}</dd></div>`).join('')}</dl>` : '')
    + (l.trap ? `<p class="trap"><b>Common mistake</b>${esc(l.trap)}</p>` : '') + '</div>';
}
export const showNotes = lo => { const l = bank.lo.get(lo); if (l) sheet(l.title, notesHTML(l)); };
export const showFacts = item => sheet(item.title, `<div class="facts" style="background:none;padding:0">${paras(item.text)}</div>`);
