// Things to look up and learn by heart: the dictionary, comparisons, figures, common mistakes and flashcards.
import { AREAS, bank } from './bank.js';
import { S, save } from './store.js';
import * as M from './model.js';
import { $, $$, esc, icon, tape, toast, plural, emo, topbar } from './ui.js';
import { figureHTML, workHTML } from './question.js';
import { begin } from './player.js';
import { versus, wordsFold, wordHTML, ownNote } from './parts.js';
import { go, act, render, turn, here } from './router.js';

const EMO = { 'Law dictionary': '📖', Figures: '🔢', Sums: '🧮', 'Common mistakes': '🧐', 'Your notes': '📝', 'Side by side': '↔️' };
const page = (title, intro, body) => ({
  tab: 'practise', title,
  top: topbar({ to: 'practise', label: 'Back', title }),
  html: `<div class="pad"><header class="head"><h1>${title}${EMO[title] ? emo(EMO[title]) : ''}</h1><p>${intro}</p></header>${body}</div>`,
});
const topicLink = l => `<button class="link" data-act="go" data-to="point-${l.id}">${esc(l.title)}</button>`;
/** One section for each area that has anything to show. */
const byArea = html => AREAS.map(a => { const body = bank.area.get(a.id).los.map(html).join(''); return body ? `<section class="block"><h2>${a.name}</h2>${body}</section>` : ''; }).join('');

export function words() {
  const letters = new Map();
  for (const w of bank.words) { const k = w.t[0].toUpperCase(); letters.set(k, [...(letters.get(k) || []), w]); }
  return {
    ...page('Law dictionary', 'The words the exam expects you to know, in plain English. In explanations, tap an underlined word to see its meaning.',
      `<label class="search">${icon('search')}<span class="sr">Find a word</span><input type="search" id="word" placeholder="Find a word" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>`
      + [...letters].sort((a, b) => a[0].localeCompare(b[0])).map(([k, list]) => `<section class="letter"><h2>${k}</h2><dl class="defs">${list.map(w => `<div data-f="${esc([w.t, ...(w.also || [])].join('|').toLowerCase())}">${wordHTML(w)}</div>`).join('')}</dl></section>`).join('') + '<p class="muted gap-t" id="none" hidden>No word like that. Try fewer letters.</p>'),
    mount: () => {
      const f = $('#word');
      f.addEventListener('input', () => {
        const q = f.value.trim().toLowerCase().replace(/'/g, '’');
        let n = 0;
        for (const s of $$('.letter')) {
          let any = false;
          for (const d of $$('[data-f]', s)) { d.hidden = !d.dataset.f.includes(q); if (!d.hidden) { any = true; n++; } }
          s.hidden = !any;
        }
        $('#none').hidden = !!n;
      });
      f.addEventListener('keydown', e => { if (e.key === 'Enter') f.blur(); });
    },
  };
}
/** The figures: the ones that get swapped first, side by side, and then all of them. */
export const figures = () => page('Figures', 'Every time limit, majority and amount in the key rules.',
  `<div class="rows">${bank.sides.filter(x => x.all).map(x => sideRow(x, 'go')).join('')}<button class="row" data-act="cards"><span class="t">Test yourself</span><span class="s">Fifteen figures, as flashcards</span><span class="r">${icon('next')}</span></button></div>`
  + byArea(l => (l.numbers.length ? `<div class="under">${topicLink(l)}<dl class="figs">${l.numbers.map(figureHTML).join('')}</dl></div>` : '')));
act.figures = { cards: () => deal({ kind: 'n' }, 'Figures') };
/** Every worked example in one place, and the questions that go with them. */
export function sums() {
  const n = Math.min(10, M.poolSize(S, { type: 'sum' }));
  return page('Sums', 'The few sums in this subject, worked line by line. Most need only one or two steps.', `<button class="btn" data-act="try">Practise ${plural(n, 'question')} with a sum</button>` + byArea(l => (l.work ? `<div class="under">${topicLink(l)}${workHTML(l.work)}</div>` : '')));
}
act.sums = { try: () => { const o = { type: 'sum', n: 10 }; begin(M.choose(S, o), 'Sums', o); } };
/** The student's weakest topics come first, and then every topic. */
export function traps() {
  const one = l => (l.trap ? `<div class="under">${topicLink(l)}<p>${esc(l.trap)}</p></div>` : ''), weak = M.weakest(S, 5).map(o => one(bank.lo.get(o.id))).join('');
  return page('Common mistakes', 'Where marks are easily lost, topic by topic.', (weak ? `<section class="block"><h2>On your weakest topics</h2>${weak}</section>` : '') + byArea(one));
}

export const notes = () => page('Your notes', 'What you’ve written, topic by topic.', byArea(l => (ownNote(l.id) ? `<div class="under own">${topicLink(l)}<p>${esc(ownNote(l.id))}</p></div>` : ''))
  || '<p>Nothing here yet. Open any topic’s key rules and tap “Add your own note”. Putting a rule in your own words is one of the best ways to remember it.</p>');

/* ---- side by side ---- */
const sideRow = (x, how) => `<button class="row" data-act="${how}" data-to="side-${x.id}"><span class="t">${esc(x.title)}</span><span class="s">${esc(x.intro)}</span><span class="r">${icon('next')}</span></button>`;
export function sides() {
  const part = (name, list) => (list.length ? `<section class="block"><h2>${name}</h2><div class="rows">${list.map(x => sideRow(x, 'go')).join('')}</div></section>` : '');
  return page('Side by side', 'Things that are easy to mix up, compared point by point.',
    AREAS.map(a => part(a.name, bank.sides.filter(x => !x.all && x.los[0][0] === a.id))).join('') + part('Figures from every area', bank.sides.filter(x => x.all)));
}
export function side(id) {
  const x = bank.sides.find(s => s.id === id), at = bank.sides.indexOf(x), nxt = bank.sides[at + 1];
  if (!x) return { redirect: 'sides' };
  return {
    ...page(esc(x.title), esc(x.intro || ''), `<div class="side">${versus(x, 'h2')}</div>${wordsFold(x)}<section class="block"><h2>Key rules</h2><div class="links">${x.los.map(l => topicLink(bank.lo.get(l))).join('')}</div></section>${nxt ? `<section class="block"><h2>Next comparison</h2><div class="rows">${sideRow(nxt, 'next')}</div></section>` : ''}`),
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
    html: `<div class="pad"><header class="head"><h1>Flashcards${emo('🃏')}</h1><p>Fifteen at a time. Cards you know come back later, at longer and longer gaps. The rest come round again until you know them.</p></header>
<button class="btn" data-act="deal">${due ? `Review ${plural(Math.min(due, 15), 'card')} due` : 'Start 15 cards'}</button>${due ? '' : '<p class="small muted gap-s">Picked for you, first from topics you’ve practised.</p>'}
<section class="block"><h2>By kind</h2><div class="rows">${kinds.map(({ k, name, sub, list }) => `<button class="row" data-act="deal" data-kind="${k}"><span class="t">${name}</span><span class="s">${sub}</span><span class="r">${known(list)}/${list.length}${icon('next')}</span></button>`).join('')}</div></section>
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
act.cards = { deal: ({ dataset: { area, kind } }) => (area ? deal({ area }, bank.area.get(area).name) : kind ? deal({ kind }, KINDS[kind][0]) : M.cardsDue(S).length ? deal({ due: true }, 'Cards due') : deal({}, 'Flashcards')) };
export { deckView as deck };

const ASK = { w: 'What does it mean?', n: 'What’s the figure?', c: 'What did the court decide?' };
/** The two sides of a card. A case asks from its story, because the exam never asks for a name. */
function faces(c) {
  if (c.kind === 'c') return { kind: 'Case', front: c.more, story: true, asked: c.more, back: c.back, name: c.front };
  return { kind: c.kind === 'w' ? 'Word' : 'Figure', front: c.front, asked: c.front, back: c.back, big: c.kind === 'n' && c.back.length <= 28 };
}
function deckView() {
  if (!deck) return { redirect: 'cards' };
  const k = deck, c = bank.cards.find(x => x.id === k.ids[k.i]);
  const shell = (mid, body, dock) => ({ full: true, title: k.name, dock, html: `<div class="pad">${body}</div>`, top: `<div class="qtop pad"><div class="in"><button class="iconbtn" data-act="back" data-to="${k.from}" aria-label="Close flashcards">${icon('close')}</button>${mid}</div></div>` });
  if (!c) return shell('<span class="mid" aria-hidden="true">Finished</span>', `<div class="card up fig"><h1 class="back">${k.first} of ${k.total}</h1><p class="more">known first time. ${k.first === k.total ? 'They’ll come back later to check they’ve stuck.' : 'You’ll see the others again tomorrow.'}</p></div>`, `<button class="btn soft" data-act="again">Another 15</button><button class="btn" data-act="back" data-to="${k.from}">Done</button>`);
  const f = faces(c), left = plural(k.ids.length - k.i, 'card');
  return shell(`${tape(k.known / k.total, '', k.was ?? 0)}<span class="count" aria-hidden="true">${k.ids.length - k.i} left</span>`,
    `<h1 class="sr">${f.kind} card, ${left} left</h1>` + (k.up ? `<div class="card k-${c.kind} up ${f.big ? 'fig' : ''}" id="answer" tabindex="-1"><p class="asked">${esc(f.asked)}</p><p class="back">${esc(f.back)}</p>${f.name ? `<p class="more small">${esc(f.name)}</p>` : ''}</div>`
      : `<button class="card k-${c.kind}" data-act="show"><span class="kind">${f.kind}${c.on ? `, on ${esc(c.on[0].toLowerCase() + c.on.slice(1))}` : ''}</span><span class="front ${f.story ? 'story' : ''}">${esc(f.front)}</span><span class="turn">${ASK[c.kind]}</span></button>`),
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
