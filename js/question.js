// Draws a question (or a whole scenario) and keeps its answer controls in step with the answer.
// ans is one entry per part: chosen option indexes, or one value per statement.
import { bank } from './bank.js';
import { isAnswered, isRight, isScenario, optionOrder, partMarks } from './model.js';
import { $, $$, esc, icon, paras, sheet, closeSheet, toast } from './ui.js';
import { S, save, storageBroken } from './store.js';
import { linked, versus, wordsFold, fold, wordHTML, ledger, ownNote, noteHTML } from './parts.js';

const words = ['no', 'one', 'two', 'three', 'four'];
export const marksText = n => `${n} mark${n === 1 ? '' : 's'}`;

/** live: the verdict is shown in the bar below, so a single question's explanation is headed “Why”. */
export function itemHTML(item, { ans = [], seed = '', show = false, live = false } = {}) {
  const scene = isScenario(item);
  return (scene ? `<section class="facts" id="facts"><h2>${esc(item.title)}</h2>${paras(item.text)}</section>` : '')
    + item.parts.map((p, i) => partHTML(item, i, ans[i], seed, show, scene, live && item.parts.length === 1)).join('');
}

function partHTML(item, i, a, seed, show, scene, why) {
  const p = item.parts[i], seen = new Set();
  const head = scene ? `<h3 class="part-h"><span>Task ${i + 1} of ${item.parts.length}</span><span>${marksText(p.m)}</span></h3>` : '';
  const hint = p.t === 'multi' ? `<p class="hint">Choose ${words[p.a.length]}.</p>` : p.t === 'match' && !show ? '<p class="hint">Tap each line to choose its match.</p>' : '';
  return `<section class="part${i ? '' : scene ? ' first' : ''}" data-part="${i}" id="part-${i}">${head}<div class="stem" id="stem-${i}">${paras(p.q).replace(/<p>(\(\d\)) ([\s\S]*?)<\/p>/g, '<p class="n"><span>$1</span> <span>$2</span></p>')}</div>${hint}${p.t === 'mcq' || p.t === 'multi' ? options(item, i, a, seed, show) : statements(item, i, a, seed, show, seen)}${show ? feedback(p, a, why, seen, scene, item.parts.findIndex(q => q.lo === p.lo) === i) : ''}</section>`;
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
      if (!good && sel && p.w[k]) why = `<small>${esc(p.w[k])}</small>`;
    }
    return `<button class="${cls}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${sel}" ${show ? 'aria-disabled="true"' : `data-act="pick" data-p="${i}" data-k="${k}"`}><span class="dot">${icon(mark)}</span><span>${tag}${esc(p.o[k])}${why}</span></button>`;
  }).join('') + '</div>';
}

const valueText = (p, v) => (p.t === 'tf' ? (v ? 'True' : 'False') : p.o[v]);
function statements(item, i, a = [], seed, show, seen) {
  const p = item.parts[i];
  return '<div class="lines">' + p.s.map((s, k) => {
    const v = a?.[k] ?? null;
    let ctl;
    if (show) {
      const ok = v === s.v, word = x => (p.t === 'tf' ? valueText(p, x).toLowerCase() : `“${valueText(p, x).replace(/“/g, '‘').replace(/”/g, '’')}”`);
      ctl = `<div class="verdict ${ok ? 'good' : 'bad'}">${icon(ok ? 'tick' : 'cross')}<div>${ok ? `<span class="sr">Correct: </span><b>${esc(valueText(p, s.v))}</b>` : `${v == null ? 'You left this blank.' : `You said ${esc(word(v))}.`} <b>It’s ${esc(word(s.v))}.</b>`}${p.w[k] ? `<small>${linked(p.w[k], seen, p.lo)}</small>` : ''}</div></div>`;
    } else if (p.t === 'tf') {
      ctl = `<div class="seg" role="radiogroup" aria-labelledby="s-${i}-${k}">${[true, false].map(b => `<button role="radio" aria-checked="${v === b}" class="${v === b ? 'sel' : ''}" data-act="say" data-p="${i}" data-k="${k}" data-v="${b ? 1 : 0}">${b ? 'True' : 'False'}</button>`).join('')}</div>`;
    } else {
      ctl = `<button class="pick${v == null ? '' : ' set'}" data-act="match" data-p="${i}" data-k="${k}" aria-haspopup="dialog" aria-describedby="s-${i}-${k}"><span>${v == null ? 'Choose' : esc(p.o[v])}</span>${icon('down')}</button>`;
    }
    return `<div class="line"><p id="s-${i}-${k}">${esc(s.x)}</p>${ctl}</div>`;
  }).join('') + '</div>';
}

function feedback(p, a, why, seen, scene, note) {
  const ok = isRight(p, a), got = ok ? 0 : partMarks(p, a, scene), lo = bank.lo.get(p.lo), verdict = ok ? 'Correct' : got ? `Partly right, ${got} of ${marksText(p.m)}` : isAnswered(p, a) ? 'Not this time' : 'Not answered';
  // After checking, the heading takes the focus, so the verdict is read out before the explanation.
  const sub = scene ? 'h5' : 'h3', head = why ? `<h2 class="fb-h plain" data-fb tabindex="-1"><span class="sr">${verdict}. </span>Why</h2>` : `<${scene ? 'h4' : 'h2'} class="fb-h" data-fb tabindex="-1">${got ? '' : icon(ok ? 'tick' : 'cross')}<span>${verdict}</span></${scene ? 'h4' : 'h2'}>`;
  const main = paras(p.e, t => linked(t, seen, p.lo));
  const rest = p.s ? '' : p.o.map((o, k) => (p.w[k] && !p.a.includes(k) && !(a || []).includes(k) ? `<li><b>${esc(o)}</b> ${linked(p.w[k], seen, p.lo)}</li>` : '')).join('');
  return `<div class="fb ${ok ? 'ok' : got ? '' : 'no'}">${head}${p.sum ? ledger(p.sum) : ''}<div class="why">${main}</div>${rest ? `<${sub}>Why not the others</${sub}><ul class="others">${rest}</ul>` : ''}${note ? noteHTML(p.lo, pen(p.lo, 'Change it')) : ''}${lo ? `<button class="link" data-act="notes" data-lo="${p.lo}">${icon('book')}<span>Key rules: ${esc(lo.title)}</span></button>${note && !ownNote(p.lo) ? pen(p.lo, 'Add your own note') : ''}` : ''}</div>`;
}

/* ---- answering ---- */
/** Applies a tap to ans and to the page, then calls changed. */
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
    const d = sheet('Choose a match', `<p class="gap-s"><b>${esc(p.s[k].x)}</b></p><div class="rows gap-s" role="radiogroup" aria-label="Matches">${optionOrder(item, i, seed).map(o => `<button class="choice" role="radio" aria-checked="${a[k] === o}" data-o="${o}"><span>${esc(p.o[o])}</span>${icon('tick')}</button>`).join('')}</div>`);
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-o]');
      if (!b) return;
      a[k] = +b.dataset.o; ans[i] = a;
      btn.classList.add('set'); $('span', btn).textContent = p.o[a[k]];
      closeSheet(); btn.focus({ preventScroll: true }); changed();
    });
  }
}

/* ---- key rules for one topic ---- */
const pen = (lo, text) => `<button class="link" data-act="jot" data-lo="${lo}">${icon('pen')}<span>${text}</span></button>`;
const list = (head, body) => (body ? `<h3>${head}</h3>${body}` : '');
export const caseHTML = (c, text = esc) => `<div><dt>${esc(c.n)}</dt><dd class="f">${text(c.f)}</dd><dd>${text(c.r)}</dd></div>`;
export const workHTML = w => `<p>${esc(w.q)}</p>${ledger(w.sum)}`;
export const figureHTML = n => `<div><dt>${esc(n.k)}</dt><dd>${esc(n.v)}</dd></div>`;
export function notesHTML(l) {
  const seen = new Set(), rules = l.points.map(x => `<li>${linked(x, seen, l.id)}</li>`).join('');
  // Words in the rules can be tapped. The rest of this topic's words are listed. After that, words from other topics can be tapped in the mistake and the cases.
  const some = seen.size, own = bank.words.filter((w, i) => w.lo === l.id && !seen.has(i));
  own.forEach(w => seen.add(bank.words.indexOf(w)));
  const link = x => linked(x, seen, l.id);
  return `<div class="note"><p class="intro">${esc(l.intro)}</p>${noteHTML(l.id, pen(l.id, 'Change it'))}<ul class="rules">${rules}</ul>${ownNote(l.id) ? '' : pen(l.id, 'Add your own note')}`
    + (l.trap ? `<p class="trap"><b>Common mistake</b> ${link(l.trap)}</p>` : '')
    + (l.since ? `<p class="keep"><b>Newer law</b> ${esc(l.since)}</p>` : '')
    + (l.work ? `<h3>Worked example</h3>${workHTML(l.work)}` : '')
    + bank.sides.filter(x => !x.all && x.los.includes(l.id)).map(x => fold(`Side by side: ${esc(x.title[0].toLowerCase() + x.title.slice(1))}`, versus(x) + wordsFold(x))).join('')
    + list(some ? 'Other words to know' : 'Words to know', own.length && `<dl class="defs">${own.map(w => `<div>${wordHTML(w)}</div>`).join('')}</dl>`)
    + list('Figures to know', l.numbers.length && `<dl class="figs">${l.numbers.map(figureHTML).join('')}</dl>`)
    + list('Cases', l.cases.length && `<p class="small muted">The stories help the rules stick. You don’t need to remember the names.</p><dl class="cases">${l.cases.map(c => caseHTML(c, link)).join('')}</dl>`) + '</div>';
}
export const showNotes = lo => { const l = bank.lo.get(lo); if (l) sheet(l.title, notesHTML(l)); };
/** Write, change or clear the note on a topic. It is kept as they type, and however the sheet is closed. */
export function jot(lo, changed) {
  const l = bank.lo.get(lo), was = ownNote(lo);
  if (!l) return;
  let timer = 0;
  const keep = () => { clearTimeout(timer); const x = box.value.trim(); if (x === ownNote(lo)) return; if (x) S.notes[lo] = { x, t: Date.now() }; else delete S.notes[lo]; save(); };
  const away = () => { if (document.hidden) keep(); }; // the phone may close the app without another word
  document.addEventListener('visibilitychange', away);
  const d = sheet('Your note', `<textarea id="jot" maxlength="3000" aria-label="Your note on ${esc(l.title)}" aria-describedby="jot-why">${esc(was)}</textarea><p class="muted gap-t" id="jot-why">${esc(l.title)}. Put the rule in your own words, or write down what catches you out. You’ll see it with the key rules, and after each question on this topic.</p>`, {
    foot: '<button class="btn auto" data-x="ok">Done</button>', high: true,
    onClose: () => { document.removeEventListener('visibilitychange', away); keep(); if (ownNote(lo) !== was) { if (!storageBroken()) toast(!ownNote(lo) ? 'Note deleted.' : box.value.length < 3000 ? 'Note saved.' : 'Only the first 3,000 characters were saved. A note cannot be longer than that.', { ms: box.value.length < 3000 ? 3200 : 8000 }); changed(); } },
  });
  const box = $('#jot', d);
  box.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(keep, 500); });
  d.addEventListener('click', e => { if (e.target.closest('[data-x]')) closeSheet(); });
}
export const showFacts = item => sheet(item.title, `<div class="facts bare">${paras(item.text)}</div>`);
