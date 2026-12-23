// Hash routes, so the iPhone's back swipe works: #today, #area-B, #point-B1c, #mock-1 …
import { $, closeAll, closeSheet, icon, hush } from './ui.js';

export const views = {};              // name -> (args) => { top, html, dock, dockCls, tab, full, title, cls, mount, unmount } or { redirect }
export const act = { all: {} };       // view name -> { action: handler(button, event) }
export let here = { name: '', args: [] };
let live = null, ours = '', move = '';     // move: how the next screen slides in
const scrolls = new Map(), stack = [];     // stack mirrors the browser history, so Back can go to the right place

export const parse = h => { const [name, ...args] = (h || '').replace(/^#/, '').split('-'); return { name: Object.hasOwn(views, name) ? name : 'today', args }; };
export function go(to, replace = false) {
  if ('#' + to === location.hash) { move = ''; return render(); }
  ours = replace ? 'swap' : 'push';
  if (replace) location.replace('#' + to); else location.hash = to;
}
export const say = t => { const s = $('#say'); s.textContent = ''; setTimeout(() => { s.textContent = t; }, 60); };

const TABS = [['today', 'Today'], ['practise', 'Practise'], ['mocks', 'Mocks'], ['progress', 'Progress']];
/** Draw the current screen. how: 'push' or 'back' slides it in, 'fade' fades, '' swaps it without movement. */
export function render({ keep = false, how = '' } = {}) {
  const at = parse(location.hash);
  let v;
  try { v = views[at.name](...at.args); } catch (e) { console.error(e); if (at.name === 'today') throw e; go('today', true); return; }
  if (v.redirect) return go(v.redirect, true);
  hush();
  live?.unmount?.();
  here = at; live = v;
  const main = $('#main'), y = window.scrollY;
  main.className = `${v.full ? 'full ' : ''}${v.cls || ''}`;
  main.innerHTML = `${v.top || ''}<div class="page ${how}">${v.html}</div>${v.dock ? `<div class="bar pad ${v.dockCls || ''}"><div class="in" id="bar">${v.dock}</div></div>` : ''}`;
  document.title = v.title ? `${v.title} | LW Practice` : 'LW Practice';
  const nav = $('#tabs');
  nav.hidden = !!v.full;
  if (!v.full) nav.innerHTML = `<div class="in">${TABS.map(([id, name]) => `<button data-act="tab" data-to="${id}" ${(v.tab || at.name) === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${name}</span></button>`).join('')}</div>`;
  v.mount?.(main);
  if (keep) window.scrollTo(0, y);
  headline();
}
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
  const how = move || (back ? '' : 'push');
  ours = move = '';
  render({ how });
  window.scrollTo(0, back ? scrolls.get(to) || 0 : 0);
  $('#main').focus({ preventScroll: true });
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
  tab: b => (parse(location.hash).name === b.dataset.to ? window.scrollTo({ top: 0, behavior: 'smooth' }) : (move = 'fade', go(b.dataset.to))),
  // Back to the parent screen. Uses real history when that is where we came from.
  back: b => { move = 'back'; if (stack[stack.length - 2] === b.dataset.to) history.back(); else go(b.dataset.to, true); },
  'close-sheet': () => closeSheet(),
};
