// Things to look up and learn by heart: the dictionary, comparisons, figures, common mistakes and flashcards.
import { AREAS, bank } from './bank.js';
import { S, save } from './store.js';
import * as M from './model.js';
import { $, esc, icon, tape, toast, plural, topbar } from './ui.js';
import { figureHTML } from './question.js';
import { go, act, render, turn, here } from './router.js';

const page = (title, intro, body) => ({
  tab: 'practise', title,
  top: topbar({ to: 'practise', label: 'Back', title }),
  html: `<div class="pad"><header class="head"><h1>${title}</h1><p>${intro}</p></header>${body}</div>`,
});
const topicLink = l => `<button class="link" data-act="go" data-to="point-${l.id}">${esc(l.title)}</button>`;
/** One section for each area that has anything to show. */
const byArea = html => AREAS.map(a => { const body = bank.area.get(a.id).los.map(html).join(''); return body ? `<section class="block"><h2>${a.name}</h2>${body}</section>` : ''; }).join('');

export function words() {
  const letters = new Map();
  for (const w of bank.words) { const k = w.t[0].toUpperCase(); letters.set(k, [...(letters.get(k) || []), w]); }
  return page('Law dictionary', 'The words the exam expects you to know, in plain English. In explanations, tap an underlined word to see its meaning.',
    [...letters].sort((a, b) => a[0].localeCompare(b[0])).map(([k, list]) => `<section class="letter"><h2>${k}</h2><dl class="defs">${list.map(w => `<div><dt>${esc(w.t)}</dt><dd>${esc(w.d)}</dd></div>`).join('')}</dl></section>`).join(''));
}
export const figures = () => page('Figures', 'Every time limit, majority and amount in the key rules.', byArea(l => (l.numbers.length ? `<div class="under">${topicLink(l)}<dl class="figs">${l.numbers.map(figureHTML).join('')}</dl></div>` : '')));
export const traps = () => page('Common mistakes', 'Where marks are easily lost, topic by topic.', byArea(l => (l.trap ? `<div class="under">${topicLink(l)}<p>${esc(l.trap)}</p></div>` : '')));

/* ---- side by side ---- */
export const sides = () => page('Side by side', 'Things that are easy to mix up, compared point by point.', `<div class="rows">${bank.sides.map(x => `<button class="row" data-act="go" data-to="side-${x.id}"><span class="t">${esc(x.title)}</span><span class="s">${x.cols.map(esc).join(', ')}</span><span class="r">${icon('next')}</span></button>`).join('')}</div>`);
export function side(id) {
  const x = bank.sides.find(s => s.id === id), at = bank.sides.indexOf(x), nxt = bank.sides[at + 1];
  if (!x) return { redirect: 'sides' };
  // Two things fit next to each other on a phone. More than two are listed under each point instead.
  const two = x.cols.length === 2;
  const table = two
    ? `<table class="versus"><thead><tr>${x.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${x.rows.map(([k, a, b]) => `<tr class="k"><th scope="rowgroup" colspan="2">${esc(k)}</th></tr><tr>${a === b ? `<td colspan="2">${esc(a)}</td>` : `<td>${esc(a)}</td><td>${esc(b)}</td>`}</tr>`).join('')}</tbody></table>`
    : x.rows.map(([k, ...vals]) => `<section class="versus-many"><h2>${esc(k)}</h2><dl>${vals.map((v, i) => `<div><dt>${esc(x.cols[i])}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`).join('');
  return {
    ...page(esc(x.title), esc(x.intro || ''), `${table}${x.note ? `<p class="trap"><b>Watch out</b> ${esc(x.note)}</p>` : ''}<section class="block"><h2>Key rules</h2><div class="links">${x.los.map(l => topicLink(bank.lo.get(l))).join('')}</div></section>${nxt ? `<section class="block"><h2>Next comparison</h2><div class="rows"><button class="row" data-act="next" data-to="side-${nxt.id}"><span class="t">${esc(nxt.title)}</span><span class="s">${nxt.cols.map(esc).join(', ')}</span><span class="r">${icon('next')}</span></button></div></section>` : ''}`),
    top: topbar({ to: 'sides', label: 'Back', title: x.title }),
  };
}
act.side = { next: b => go(b.dataset.to, true) };

/* ---- flashcards ---- */
const KINDS = { w: ['Words', 'A law word on the front, its meaning on the back'], n: ['Figures', 'Time limits, majorities and amounts'], c: ['Cases', 'What happened on the front, the decision on the back'] };
let deck = null;
export function cards() {
  const due = M.cardsDue(S).length, known = list => list.filter(x => S.cards[x.id]?.b >= 1).length, count = list => `${known(list)} of ${list.length} known`;
  const kinds = Object.entries(KINDS).map(([k, [name, sub]]) => ({ k, name, sub, list: M.cardPool({ kind: k }) })).filter(x => x.list.length);
  return {
    tab: 'practise', title: 'Flashcards',
    top: topbar({ to: 'practise', label: 'Back', title: 'Flashcards' }),
    html: `<div class="pad"><header class="head"><h1>Flashcards</h1><p>Fifteen at a time. Cards you know come back later, at longer and longer gaps. The rest come round again until you know them.</p></header>
${due ? `<button class="btn gap-b" data-act="deal">Review ${plural(Math.min(due, 15), 'card')} due</button>` : ''}
<div class="rows">${kinds.map(({ k, name, sub, list }) => `<button class="row" data-act="deal" data-kind="${k}"><span class="t">${name}</span><span class="s">${sub}</span><span class="r">${known(list)}/${list.length}${icon('next')}</span></button>`).join('')}</div>
<section class="block"><h2>By area</h2><div class="rows">${AREAS.map(a => `<button class="row" data-act="deal" data-area="${a.id}"><span class="t">${a.name}</span><span class="s">${count(M.cardPool({ area: a.id }))}</span><span class="r">${icon('next')}</span></button>`).join('')}</div></section></div>`,
  };
}
export function deal(o, name) {
  const ids = o.due ? M.shuffled(M.cardsDue(S).map(c => c.id), Date.now()).slice(0, 15) : M.chooseCards(S, o);
  if (!ids.length) return toast('No cards here.');
  const again = here.name === 'deck';
  deck = { ids, o, i: 0, up: false, known: 0, first: 0, total: ids.length, fresh: new Set(ids), name, from: again ? deck.from : here.name === 'point' ? `point-${o.lo}` : 'cards' };
  if (again) turn(); else go('deck');
}
act.cards = { deal: ({ dataset: { area, kind } }) => (area ? deal({ area }, bank.area.get(area).name) : kind ? deal({ kind }, KINDS[kind][0]) : deal({ due: true }, 'Cards due')) };
export { deckView as deck };

const ASK = { w: 'What does it mean?', n: 'What’s the figure?', c: 'What did the court decide?' };
/** The two sides of a card. A case asks from its story, because the exam never asks for a name. */
function faces(c) {
  if (c.kind === 'c') return { kind: 'Case', front: c.more, story: true, asked: c.front, back: c.back };
  return { kind: c.kind === 'w' ? 'Word' : 'Figure', front: c.front, asked: c.front, back: c.back, big: c.kind === 'n' && c.back.length <= 28 };
}
function deckView() {
  if (!deck) return { redirect: 'cards' };
  const k = deck, c = bank.cards.find(x => x.id === k.ids[k.i]);
  const shell = (mid, body, dock) => ({ full: true, title: k.name, dock, html: `<div class="pad">${body}</div>`, top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="${k.from}" aria-label="Close flashcards">${icon('close')}</button>${mid}</div></div>` });
  if (!c) return shell('<span class="mid" aria-hidden="true">Finished</span>', `<div class="card up fig"><h1 class="back">${k.first} of ${k.total}</h1><p class="more">known first time. ${k.first === k.total ? 'They’ll come back later to check they’ve stuck.' : 'You’ll see the others again tomorrow.'}</p></div>`, `<button class="btn soft" data-act="again">Another 15</button><button class="btn" data-act="back" data-to="${k.from}">Done</button>`);
  const f = faces(c), left = plural(k.ids.length - k.i, 'card');
  return shell(`${tape(k.known / k.total, '', k.was ?? 0)}<span class="count" aria-hidden="true">${k.ids.length - k.i} left</span>`,
    `<h1 class="sr">${f.kind} card, ${left} left</h1>` + (k.up ? `<div class="card up ${f.big ? 'fig' : ''}" id="answer" tabindex="-1"><p class="asked">${esc(f.asked)}</p><p class="back">${esc(f.back)}</p></div>`
      : `<button class="card" data-act="show"><span class="kind">${f.kind}${c.on ? `, on ${esc(c.on[0].toLowerCase() + c.on.slice(1))}` : ''}</span><span class="front ${f.story ? 'story' : ''}">${esc(f.front)}</span><span class="turn">${ASK[c.kind]}</span></button>`),
    k.up ? '<button class="btn soft even" data-act="grade" data-v="0">Not yet</button><button class="btn even" data-act="grade" data-v="1">Knew it</button>' : '<button class="btn" data-act="show">Show the answer</button>');
}
act.deck = {
  show: () => { deck.up = true; render(); $('#answer').focus({ preventScroll: true }); },
  again: () => deal(deck.o, deck.name),
  grade: b => {
    const k = deck, id = k.ids[k.i], knew = b.dataset.v === '1', first = k.fresh.delete(id);
    if (first || !knew) M.gradeCard(S, id, knew);
    else S.cards[id] = { b: 1, d: M.midnight(Date.now(), 1) };
    k.was = k.known / k.total;
    if (knew) { k.known++; if (first) k.first++; } else k.ids.push(id);
    k.i++; k.up = false; save(); turn();
  },
};
