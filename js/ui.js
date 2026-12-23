// Small building blocks shared by every screen.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const paras = s => String(s).split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

const P = {
  today: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.2"/><path d="M4 10h16M8.5 3.2v4M15.5 3.2v4M9 14.8l2.2 2.2 4-4"/>',
  practise: '<path d="M4 6.5h2M4 12h2M4 17.5h2M9.5 6.5H20M9.5 12H20M9.5 17.5H15"/>',
  mocks: '<circle cx="12" cy="13.2" r="7.6"/><path d="M12 9.2v4l2.6 1.8M9.6 2.8h4.8"/>',
  progress: '<path d="M4 20h16M6.5 16.5v-4M12 16.5V5M17.5 16.5V9"/>',
  gear: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8l1.1 2.7 2.4.9 2.7-1.1 1.6 1.6-1.1 2.7.9 2.4 2.7 1.1-.1.1-2.6 1-.9 2.4 1.1 2.7-1.6 1.6-2.7-1.1-2.4.9L12 21.2l-1.1-2.5-2.4-.9-2.7 1.1-1.6-1.6 1.1-2.7-.9-2.4L1.8 12l2.6-1.1.9-2.4-1.1-2.7 1.6-1.6 2.7 1.1 2.4-.9z" transform="translate(1.2 1.2) scale(.9)"/>',
  back: '<path d="M14.5 5l-7 7 7 7"/>', next: '<path d="M9.5 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  flag: '<path d="M7 3.5h10v17l-5-4-5 4z"/>', tick: '<path d="M5 12.8l4.4 4.4L19 7.4"/>', cross: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.5L20.5 20.5"/>', down: '<path d="M6 9.5l6 6 6-6"/>',
  book: '<path d="M12 6.2C10 4.6 7 4.2 3.5 4.6v13.6c3.5-.4 6.5 0 8.5 1.6 2-1.6 5-2 8.5-1.6V4.6C17 4.2 14 4.6 12 6.2zM12 6.2v13.6"/>',
  cards: '<rect x="7.5" y="3.8" width="12.5" height="14" rx="2"/><path d="M4 8v10.4a2 2 0 0 0 2 2h9"/>',
  scales: '<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.5 6.5h5zM19 7l-2.5 6.5h5z"/>',
  share: '<path d="M12 14.5V3.5M8.2 6.8L12 3.2l3.8 3.6M7.5 10.5H6v10h12v-10h-1.5"/>',
  plus: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  dots: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>', grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  facts: '<path d="M6 3.5h8.5L19 8v12.5H6zM14 3.5V8.5h5M9 12.5h7M9 16h5"/>', play: '<path d="M8 5.2v13.6L19 12z"/>', edit: '<path d="M5 19l.8-3.8L16 5l3 3L8.8 18.2zM14 7l3 3"/>',
  up: '<path d="M12 19V6M6.5 11L12 5.5 17.5 11"/>', fall: '<path d="M12 5v13M6.5 13L12 18.5 17.5 13"/>', same: '<path d="M5.5 12h13"/>',
};
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${P[n] || ''}</svg>`;

/** A length of tape filled to v (0 to 1). */
export const tape = (v, label) => `<span class="tape${v >= .995 ? ' full' : ''}"${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}><i style="--v:${Math.max(0, Math.min(1, v)).toFixed(3)}"></i></span>`;

/** The section sign as a woven ribbon, inked to p (0 to 1). Three strands, in the order the ink runs:
 *  the top loop, its tail (which passes under the lower loop) and the lower loop. */
const S1 = 'M150 66C144 36 124 22 98 22C66 22 46 42 46 70C46 100 70 116 104 134C140 153 160 172 160 204';
const S2 = 'M160 204C160 228 146 243 124 250';
const S3 = 'M76 110C54 116 40 132 40 156C40 188 60 207 96 226C130 244 154 260 154 290C154 318 134 338 102 338C76 338 56 324 50 294';
// The last stretch of the top loop. The tail starts with it, so the two overlap and no seam shows.
const JOIN = 'M158.8 191.3C159.6 195.3 160.0 199.5 160.0 204.0';
const CUTS = [0, 0.422, 0.500, 1];
export function sign(p, label = '') {
  const strand = (d, i) => {
    const v = Math.max(0, Math.min(1, (p - CUTS[i]) / (CUTS[i + 1] - CUTS[i]))) * 100, body = i === 1 ? d.replace('M160 204', JOIN) : d;
    return `${i === 1 ? '' : `<path d="${d}" pathLength="100" stroke="var(--field)" stroke-width="46" stroke-dasharray="${i ? 100 : 86} 100"/>`}<path d="${body}" stroke="var(--track)" stroke-width="30"/>${v > 0 ? `<path class="f f${i + 1}" d="${body}" pathLength="100" stroke="var(--on-field)" stroke-width="30" stroke-dasharray="${v.toFixed(1)} 300"/>` : ''}`;
  };
  return `<svg class="sign" viewBox="18 4 162 352" fill="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${strand(S2, 1)}${strand(S3, 2)}${strand(S1, 0)}${p > CUTS[1] ? `<path class="j" d="${JOIN}L160 206" stroke="var(--on-field)" stroke-width="30"/>` : ''}</svg>`;
}

/** The bar across the top of a screen: Back or a lead on the left, title in the middle, one control on the right. */
export const topbar = ({ to, label = 'Back', shut = false, lead = '', title = '', note = '', right = '' }) =>
  `<header class="top pad"><div class="in">${to ? `<button class="iconbtn" data-act="back" data-to="${to}" aria-label="${esc(label)}">${icon(shut ? 'close' : 'back')}</button>` : lead || '<span></span>'}<span class="mid" aria-hidden="true">${note ? `<span class="t0">${esc(note)}</span>` : ''}<span class="tt">${esc(title)}</span></span>${right || '<span></span>'}</div></header>`;

/* ---- a second tap ---- */
// When a tap changes what is under the finger, the second half of a double tap must not press the
// new thing. So taps are ignored for a moment after a change. Keyboard presses (detail 0) are not.
let calm = 0;
export const hush = (ms = 400) => { calm = performance.now() + ms; };
addEventListener('click', e => { if (e.detail && performance.now() < calm) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ---- dialogs ---- */
let opened = null;
const lock = on => document.documentElement.classList.toggle('locked', on);
export function closeSheet() { opened?.close(); }
export function closeAll() { closeSheet(); $$('dialog.ask').forEach(d => d.close()); }
/** A panel over the page. foot stays in view while the rest scrolls. high puts it at the top, clear of the keyboard. */
export function sheet(title, html, { onClose, foot = '', high = false } = {}) {
  closeSheet();
  const d = document.createElement('dialog');
  d.className = `sheet${high ? ' high' : ''}`;
  d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="sheet-h"><h2>${esc(title)}</h2><button class="iconbtn" data-act="close-sheet" aria-label="Close">${icon('close')}</button></div><div class="sheet-b${foot ? ' footed' : ''}">${html}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}`;
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { if (opened === d) { opened = null; lock(false); } d.remove(); hush(300); onClose?.(); });
  document.body.append(d);
  opened = d; lock(true); d.showModal(); hush(300);
  return d;
}
/** A yes/no question. Resolves true or false. */
export function ask({ title, text = '', yes, no = 'Cancel', danger = false }) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.setAttribute('aria-label', title);
    d.innerHTML = `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}<div class="btns"><button class="btn ${danger ? 'danger' : ''}" value="y">${esc(yes)}</button>${no ? `<button class="btn soft" value="n">${esc(no)}</button>` : ''}</div>`;
    let answer = false;
    d.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { answer = b.value === 'y'; d.close(); } });
    d.addEventListener('close', () => { d.remove(); if (!opened) lock(false); hush(300); done(answer); });
    document.body.append(d);
    lock(true); d.showModal(); hush(500);
  });
}
let tt = 0;
export function toast(text, { label, act, ms = 3200 } = {}) {
  const t = $('#toast');
  clearTimeout(tt);
  t.replaceChildren(Object.assign(document.createElement('span'), { textContent: text }));
  if (label) { const b = Object.assign(document.createElement('button'), { textContent: label }); b.onclick = () => { t.classList.remove('on'); act(); }; t.append(b); }
  requestAnimationFrame(() => t.classList.add('on'));
  tt = setTimeout(() => { t.classList.remove('on'); tt = setTimeout(() => t.replaceChildren(), 250); }, label ? Math.max(ms, 8000) : ms);
}
export const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
export const mins = s => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`);
export const when = (t, now = Date.now()) => {
  const a = new Date(t), b = new Date(now), days = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : a.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};
