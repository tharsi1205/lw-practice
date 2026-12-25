// Hash routes, so the iPhone's back swipe works: #today, #area-B, #point-B1c, #mock-1 …
import { $, $$, closeAll, closeSheet, icon, hush, glideTo, untoast } from './ui.js';

export const views = {};              // name -> (args) => { top, html, dock, dockCls, tab, full, title, cls, mount, unmount, retap } or { redirect }
export const act = { all: {} };       // view name -> { action: handler(button, event) }
export let here = { name: '', args: [] };
let live = null, ours = '', move = '', tab = '';     // move: how the next screen slides in. tab: the tab the student is in
const scrolls = new Map(), stack = [];               // stack mirrors the browser history, so Back can go to the right place

export const parse = h => { const [name, ...args] = (h || '').replace(/^#/, '').split('-'); return { name: Object.hasOwn(views, name) ? name : 'today', args }; };
export function go(to, replace = false) {
  if ('#' + to === location.hash) { move = ''; return render(); }
  ours = replace ? 'swap' : 'push';
  if (replace) location.replace('#' + to); else location.hash = to;
}

const TABS = [['today', 'Today'], ['practise', 'Practise'], ['mocks', 'Mocks'], ['progress', 'Progress']];
const nameOf = el => (el?.dataset?.act ? JSON.stringify(el.dataset) : '');
/** Draw the current screen. how: 'push' or 'back' slides it in, '' swaps it without movement. keep: stay at the same place on it, on the same button. */
export function render({ keep = false, how = '' } = {}) {
  const at = parse(location.hash);
  let v;
  try { v = views[at.name](...at.args); } catch (e) { console.error(e); if (at.name === 'today') throw e; go('today', true); return; }
  if (v.redirect) return go(v.redirect, true);
  hush();
  live?.unmount?.();
  here = at; live = v;
  const main = $('#main'), y = window.scrollY, held = keep && nameOf(document.activeElement);
  main.className = `${v.full ? 'full ' : ''}${v.cls || ''}`;
  main.innerHTML = `${v.top || ''}<div class="page ${how}">${v.html}</div>${v.dock ? `<div class="bar pad ${v.dockCls || ''}"><div class="in" id="bar">${v.dock}</div></div>` : ''}`;
  document.title = v.title ? `${v.title} | LW Practice` : 'LW Practice';
  const nav = $('#tabs');
  nav.hidden = !!v.full;
  // A topic opened from Progress is still in Progress, so the tab only changes on a tab's own screen.
  if (TABS.some(t => t[0] === at.name) || !tab) tab = v.tab || at.name;
  if (!v.full) nav.innerHTML = `<div class="hump"><svg class="flare" viewBox="0 0 40 64" aria-hidden="true"><path d="M0 64c14 0 18-8 22-22l7-24C32 6 36 0 41 0v64z"/></svg><div class="in">${TABS.map(([id, name]) => `<button data-act="tab" data-to="${id}" aria-label="${name}" ${tab === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${name}</span></button>`).join('')}</div><svg class="flare" viewBox="0 0 40 64" aria-hidden="true"><path d="M0 64c14 0 18-8 22-22l7-24C32 6 36 0 41 0v64z"/></svg></div>`;
  v.mount?.(main);
  if (keep) window.scrollTo(0, y);
  if (held) $$('[data-act]', main).find(b => nameOf(b) === held)?.focus({ preventScroll: true });
  headline();
}
/** Put the focus on a screen's heading, so that it is read out from the top. */
function fromTop() { const h = $('#main h1'); if (h) h.tabIndex = -1; (h || $('#main')).focus({ preventScroll: true }); }
/** Show the next of several things on the same screen, such as the next question, from the top. */
export function turn(how = 'push') { untoast(); render({ how }); window.scrollTo(0, 0); fromTop(); }

/** The title moves into the top bar once the big heading has scrolled under it. */
function headline() {
  const top = $('#main > .top'), h = $('#main h1');
  if (!top) return;
  top.classList.toggle('stuck', window.scrollY > 6);
  top.classList.toggle('on', !!h && !h.classList.contains('sr') && h.getBoundingClientRect().bottom < top.getBoundingClientRect().bottom + 2);
}
function onHash(e) {
  closeAll();
  const from = e.oldURL.split('#')[1] || '', to = location.hash.slice(1);
  scrolls.set(from, lastY);
  const back = !ours;
  if (ours === 'swap') stack[stack.length - 1] = to;
  else if (back && stack[stack.length - 2] === to) stack.pop();
  else stack.push(to);
  // A swipe back already has its own animation, so only the Back button gets one of ours.
  const how = move === 'none' ? '' : move || (back ? '' : 'push');
  ours = move = '';
  render({ how });
  window.scrollTo(0, back ? scrolls.get(to) || 0 : 0);
  fromTop();
}
let lastY = 0;
export function start() {
  addEventListener('scroll', () => { lastY = window.scrollY; headline(); }, { passive: true });
  addEventListener('hashchange', onHash);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const f = act[here.name]?.[b.dataset.act] || act.all[b.dataset.act];
    if (f) { e.preventDefault(); f(b, e); }
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) history.replaceState(null, '', '#today');
  stack.push(location.hash.slice(1));
  render();
}
act.all = {
  go: b => go(b.dataset.to),
  tab: b => { if (here.name === b.dataset.to) { live.retap?.(); glideTo(0); } else { move = 'none'; go(b.dataset.to); } },
  // Back to the screen before this one. A finished session or test isn't somewhere to go back to.
  back: b => { move = 'back'; const prev = stack[stack.length - 2]; if (prev && (prev === b.dataset.to || !/^(play|sit|deck|welcome)/.test(prev))) history.back(); else go(b.dataset.to, true); },
  'close-sheet': () => closeSheet(),
};
