// Small building blocks shared by every screen.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const paras = (s, mark = esc) => String(s).split(/\n{2,}/).map(p => `<p>${mark(p).replace(/\n/g, '<br>')}</p>`).join('');
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-GB')}\u00a0${n === 1 ? one : many}`;

const P = {
  today: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.2"/><path d="M4 10h16M8.5 3.2v4M15.5 3.2v4M9 14.8l2.2 2.2 4-4"/>',
  practise: '<path d="M4 6.5h2M4 12h2M4 17.5h2M9.5 6.5H20M9.5 12H20M9.5 17.5H15"/>',
  mocks: '<circle cx="12" cy="13.2" r="7.6"/><path d="M12 9.2v4l2.6 1.8M9.6 2.8h4.8"/>',
  progress: '<path d="M4 20h16M6.5 16.5v-4M12 16.5V5M17.5 16.5V9"/>',
  settings: '<path d="M3.5 7.5h8M16.5 7.5h4M3.5 16.5h4M12.5 16.5h8"/><circle cx="14" cy="7.5" r="2.5"/><circle cx="10" cy="16.5" r="2.5"/>',
  back: '<path d="M14.5 5l-7 7 7 7"/>', next: '<path d="M9.5 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  flag: '<path d="M6 21V4h13.5l-3.2 4.5 3.2 4.5H6"/>', tick: '<path d="M5 12.8l4.4 4.4L19 7.4"/>', cross: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  pen: '<path d="M4.5 19.5l.9-4.2L16.3 4.4a1.7 1.7 0 0 1 2.4 0l.9.9a1.7 1.7 0 0 1 0 2.4L8.7 18.6zM14.3 6.4l3.3 3.3"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.5L20.5 20.5"/>', down: '<path d="M6 9.5l6 6 6-6"/>',
  book: '<path d="M12 6.2C10 4.6 7 4.2 3.5 4.6v13.6c3.5-.4 6.5 0 8.5 1.6 2-1.6 5-2 8.5-1.6V4.6C17 4.2 14 4.6 12 6.2zM12 6.2v13.6"/>',
  cards: '<rect x="7.5" y="3.8" width="12.5" height="14" rx="2"/><path d="M4 8v10.4a2 2 0 0 0 2 2h9"/>',
  share: '<path d="M12 14.5V3.5M8.2 6.8L12 3.2l3.8 3.6M7.5 10.5H6v10h12v-10h-1.5"/>',
  plus: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  facts: '<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5M9 12.5h7M9 16h5"/>',
  up: '<path d="M12 19V6M6.5 11L12 5.5 17.5 11"/>', fall: '<path d="M12 5v13M6.5 13L12 18.5 17.5 13"/>',
  play: '<path d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10-6.4a.8.8 0 0 0 0-1.4l-10-6.4a.8.8 0 0 0-1.2.7z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.2V12l3 2"/>',
  tune: '<path d="M4 7h16M7 12h10M10 17h4"/>',
  A: '<path d="M4 9.2L12 4l8 5.2zM6.5 9.5V17M10.2 9.5V17M13.8 9.5V17M17.5 9.5V17M4 20h16M5.2 17h13.6"/>',
  B: '<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5M9 16.4c1-2.4 1.9-2.4 2.3-.6.4 1.2 1 1 1.6.1.6-1 1.4-.7 2.1.5"/>',
  C: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3.5 12.5h17M12 11.5v2"/>',
  D: '<path d="M5 20.5v-15a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M15 10h2.5a2 2 0 0 1 2 2v8.5M3.5 20.5h17M8.3 7.5h3.4M8.3 11h3.4M8.3 14.5h3.4"/>',
  E: '<path d="M11 4.5a8 8 0 1 0 8.5 8.5H11z"/><path d="M14.5 3.7a8 8 0 0 1 5.8 5.8h-5.8z"/>',
  F: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c0-3.2 2.4-5.2 5.5-5.2s5.5 2 5.5 5.2M15.5 5.2a3.2 3.2 0 0 1 0 5.7M17 14.6c2.2.6 3.5 2.4 3.5 4.9"/>',
  G: '<path d="M3.5 6.5l6 6 3.5-3.5 7.5 7.5M20.5 11.5v5h-5"/>',
  H: '<path d="M12 3.2l7.5 2.8v5.5c0 4.6-3.1 7.8-7.5 9.3-4.4-1.5-7.5-4.7-7.5-9.3V6zM12 8.5v4.2M12 15.9v.1"/>',
  guess: '<path d="M8.6 9a3.5 3.5 0 1 1 5.2 3.1c-1.1.6-1.8 1.3-1.8 2.6M12 18.4v.1"/>',
};
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[n] || ''}</svg>`;

/** A length of tape filled to v (0 to 1), growing from where it was last. */
export const tape = (v, label, from = v) => `<span class="tape${v >= .995 ? ' full' : ''}"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}><i${v > 0 ? '' : ' class="nil"'} style="--v:${Math.max(0, Math.min(1, v)).toFixed(3)};--from:${from.toFixed(3)}"></i></span>`;

/** Progress as a row of twelve beads. */
export const beads = v => `<span class="beads" aria-hidden="true">${[...Array(12)].map((_, i) => `<i${v * 12 > i + (i ? .5 : 0) ? ' class="on"' : ''}></i>`).join('')}</span>`;
/** A small picture after a heading. It says nothing the heading doesn't, so it isn't read out. */
export const emo = e => ` <span class="emo" aria-hidden="true">${e}</span>`;

/** The section sign as a woven ribbon, inked to p (0 to 1) from where it was last. Three strands, in the order the ink runs:
 *  the top loop, its tail (which passes under the lower loop) and the lower loop. */
const S1 = 'M150 66C144 36 124 22 98 22C66 22 46 42 46 70C46 100 70 116 104 134C140 153 160 172 160 204';
const S2 = 'M160 204C160 228 146 243 124 250';
const S3 = 'M76 110C54 116 40 132 40 156C40 188 60 207 96 226C130 244 154 260 154 290C154 318 134 338 102 338C76 338 56 324 50 294';
// The last stretch of the top loop. The tail starts with it, so the two overlap and no seam shows.
const JOIN = 'M158.8 191.3C159.6 195.3 160.0 199.5 160.0 204.0';
const CUTS = [0, 0.422, 0.500, 1];
export function sign(p, label = '', from = p) {
  // Each strand's share of the .8 seconds, so the ink moves at one speed from start to finish.
  const run = i => { const a = Math.max(from, CUTS[i]), b = Math.min(p, CUTS[i + 1]); return [(b - a) / (p - from) * .8, .25 + (a - from) / (p - from) * .8].map(x => x.toFixed(2)); };
  const strand = (d, i) => {
    const part = q => Math.max(0, Math.min(1, (q - CUTS[i]) / (CUTS[i + 1] - CUTS[i]))) * 100, v = part(p), was = Math.min(v, part(from)), body = i === 1 ? d.replace('M160 204', JOIN) : d;
    return `${i === 1 ? '' : `<path d="${d}" pathLength="100" stroke="var(--field)" stroke-width="46" stroke-dasharray="${i ? 100 : 86} 100"/>`}<path d="${body}" stroke="var(--track)" stroke-width="30"/>${v > 0 ? `<path${v > was ? ` style="--was:${was.toFixed(1)} 300;animation:ink ${run(i)[0]}s ${run(i)[1]}s linear both"` : ''} d="${body}" pathLength="100" stroke="var(--on-field)" stroke-width="30" stroke-dasharray="${v.toFixed(1)} 300"/>` : ''}`;
  };
  return `<svg class="sign" viewBox="18 4 162 352" fill="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${strand(S2, 1)}${strand(S3, 2)}${strand(S1, 0)}${p > CUTS[1] ? `<path${from < CUTS[1] ? ` style="animation:fade .01s ${+run(0)[0] + +run(0)[1]}s both"` : ''} d="${JOIN}L160 206" stroke="var(--on-field)" stroke-width="30"/>` : ''}</svg>`;
}

/** The bar across the top of a screen: Back or a lead on the left, title in the middle, one control on the right.
 *  Back returns to the screen before this one; to is where it goes if there isn't one. */
export const topbar = ({ to, label = 'Back', shut = false, lead = '', title = '', note = '', right = '' }) =>
  `<header class="top pad"><div class="in">${to ? `<button class="iconbtn" data-act="back" data-to="${to}" aria-label="${esc(label)}">${icon(shut ? 'close' : 'back')}</button>` : lead || '<span></span>'}<span class="mid" aria-hidden="true">${note ? `<span class="t0">${esc(note)}</span>` : ''}<span class="tt">${esc(title)}</span></span>${right || '<span></span>'}</div></header>`;

/* ---- taps and keys ---- */
// iPhone shows that a button is being pressed only if something is listening for touches.
document.addEventListener('touchstart', () => {}, { passive: true });
// When a tap changes what is under the finger, the second half of a double tap must not press the new
// thing. So for a moment after a change, taps in the same place are ignored. Keyboard presses (detail 0) are not.
let calm = 0, spot = { x: -99, y: -99 };
document.addEventListener('toggle', e => { if (e.target.matches('details')) hush(300); }, true); // a double tap opens a fold once
export const hush = (ms = 400) => { calm = performance.now() + ms; };
addEventListener('click', e => {
  if (!e.detail) return;
  if (performance.now() < calm && Math.hypot(e.clientX - spot.x, e.clientY - spot.y) < 40) { e.stopPropagation(); e.preventDefault(); } else spot = { x: e.clientX, y: e.clientY };
}, true);
// Holding a key down presses a button once, and the arrow keys move between the choices in a group.
addEventListener('keydown', e => {
  if (e.target.matches?.('.term') && (e.key === 'Enter' || e.key === ' ')) { if (!e.repeat) e.target.click(); return e.preventDefault(); }
  const b = e.target.closest?.('button');
  if (!b) return;
  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) return e.preventDefault();
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], group = step && b.closest('[role=radiogroup]');
  if (group) { const all = $$('[role=radio]', group); all[(all.indexOf(b) + step + all.length) % all.length].focus(); e.preventDefault(); }
}, true);

const still = matchMedia('(prefers-reduced-motion:reduce)');
const scroller = still.matches ? 'auto' : 'smooth';
/** Scroll smoothly, or at once for people who have asked for less movement. */
export const glideTo = top => window.scrollTo({ top, behavior: scroller });
export const glideBy = top => window.scrollBy({ top, behavior: scroller });

/* ---- dialogs ---- */
let opened = null;
const lock = on => document.documentElement.classList.toggle('locked', on);
export function closeSheet() { opened?.close(); }
export function closeAll() { closeSheet(); $$('dialog.ask[open]').forEach(d => d.close()); }
/** A panel over the page. foot stays in view while the rest scrolls. high is for typing: the panel is at the top and its button is by the heading, where the keyboard can't cover it. */
export function sheet(title, html, { onClose, foot = '', high = false } = {}) {
  closeSheet();
  const d = document.createElement('dialog');
  d.className = `sheet${high ? ' high' : ''}`;
  d.setAttribute('aria-label', title);
  // The heading takes the focus, so it is read out first and no button is one key press away.
  d.innerHTML = `<div class="sheet-h"><h2 tabindex="-1" autofocus>${esc(title)}</h2>${high ? foot : `<button class="iconbtn" data-act="close-sheet" aria-label="Close">${icon('close')}</button>`}</div><div class="sheet-b${foot ? ' footed' : ''}" tabindex="0">${html}</div>${foot && !high ? `<div class="sheet-f">${foot}</div>` : ''}`;
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => {
    if (opened === d) { opened = null; lock(false); }
    hush(300);
    onClose?.();
    slideAway(d);
  }, { once: true });
  document.body.append(d);
  opened = d; lock(true); d.showModal(); hush(300);
  return d;
}
/** A closed sheet stays for a moment as a picture of itself, sliding out of view. */
function slideAway(d) {
  if (still.matches) return d.remove();
  d.inert = true;
  d.setAttribute('aria-hidden', 'true');
  d.classList.add('gone');
  setTimeout(() => d.remove(), 200);
}
/** A yes/no question. Resolves true or false. */
export function ask({ title, text = '', yes, no = 'Cancel', danger = false }) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.setAttribute('aria-label', title);
    d.innerHTML = `<h2 tabindex="-1" autofocus>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="btns"><button class="btn ${danger ? 'danger' : ''}" value="y">${esc(yes)}</button>${no ? `<button class="btn soft" value="n">${esc(no)}</button>` : ''}</div>`;
    let answer = false;
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { answer = b.value === 'y'; d.close(); } });
    d.addEventListener('close', () => { d.remove(); if (!opened) lock(false); hush(300); done(answer); });
    document.body.append(d);
    lock(true); d.showModal(); hush(500);
  });
}

/* ---- the message at the bottom ---- */
let tt = 0;
export function toast(text, { label, act, ms = 3200 } = {}) {
  const t = $('#toast');
  clearTimeout(tt);
  t.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }));
  if (label) { const b = Object.assign(document.createElement('button'), { textContent: label }); b.onclick = () => { t.classList.remove('on'); act(); }; t.append(b); }
  requestAnimationFrame(() => t.classList.add('on'));
  tt = setTimeout(untoast, label ? Math.max(ms, 8000) : ms);
}
/** Take the message away, for instance because the question it was about has gone. */
export function untoast() { const t = $('#toast'); clearTimeout(tt); t.classList.remove('on'); tt = setTimeout(() => t.replaceChildren(), 250); }

/** Read something out. It is cleared again, so it isn't found later as if it belonged to the screen. */
let speaking = 0;
export const say = t => { const s = $('#say'); clearTimeout(speaking); s.textContent = ''; speaking = setTimeout(() => { s.textContent = t; speaking = setTimeout(() => { s.textContent = ''; }, 4000); }, 120); };

/* ---- where the app is running ---- */
export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Opened from the Home Screen rather than in a browser. */
export const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/* ---- words for times ---- */
export const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
export const mins = s => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`);
/** A guess at a length of time, no more exact than it deserves. */
export const about = m => `about ${m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5} min`;
/** A date in British order. The day never gets separated from its month at the end of a line. */
export const date = (t, parts = { day: 'numeric', month: 'long' }) => new Date(t).toLocaleDateString('en-GB', parts).replace(/(\d) /g, '$1\u00a0');
export const when = (t, now = Date.now()) => {
  const a = new Date(t), b = new Date(now), days = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : date(t, { day: 'numeric', month: 'short' });
};
export const longDay = t => date(t, { weekday: 'long', day: 'numeric', month: 'long' });
