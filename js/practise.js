// The Practise screen, search, and the pages for one area and one topic.
import { AREAS, bank } from './bank.js';
import { S, save } from './store.js';
import * as M from './model.js';
import { $, $$, esc, icon, beads, emo, sheet, closeSheet, when, plural, topbar, say } from './ui.js';
import { notesHTML } from './question.js';
import { begin, starters } from './player.js';
import { stateTag, topicRow, ownNote } from './parts.js';
import { deal } from './revise.js';
import { act, render, here } from './router.js';

const pct = v => `${Math.round(v * 100)}% secure`;
const inPractice = xs => xs.filter(x => !x.mock || M.mockDone(S, x.mock));

/* ---- Practise ---- */
let term = '';
export function practise() {
  const wrong = M.mistakes(S).length, fl = M.flagged(S).length, scenes = M.poolSize(S, { type: 'scenario', source: 'new' }), due = M.cardsDue(S).length, mine = bank.los.filter(l => ownNote(l.id)).length;
  const tile = (what, n, text, off, tint) => `<button class="tile ${tint}" ${what} ${off ? 'disabled' : ''}><span class="n">${n}</span><span class="t">${text}</span></button>`;
  const look = (to, title, sub) => `<button class="row" data-act="go" data-to="${to}"><span class="t">${title}</span><span class="s">${sub}</span><span class="r">${icon('next')}</span></button>`;
  return {
    tab: 'practise', title: 'Practise',
    top: topbar({ title: 'Practise' }),
    html: `<div class="pad"><header class="head"><h1>Practise${emo('✏️')}</h1></header>
<label class="search">${icon('search')}<span class="sr">Search topics, words and cases</span><input type="search" id="find" placeholder="Search the syllabus" value="${esc(term)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button class="iconbtn clear" type="button" data-act="clear" aria-label="Clear search" ${term ? '' : 'hidden'}>${icon('close')}</button></label>
<div id="found">${found()}</div>
<div id="browse" ${term ? 'hidden' : ''}>
<div class="tiles gap-t">${tile('data-act="mistakes"', wrong, `${wrong === 1 ? 'Mistake' : 'Mistakes'} to clear`, !wrong, 'pink')}${tile('data-act="scenes"', scenes || icon('facts'), scenes ? 'New scenarios, two at a time' : 'Scenarios, two at a time', false, 'yellow')}${tile('data-act="go" data-to="cards"', due || icon('cards'), due ? 'Flashcards due' : 'Flashcards', false, 'sky')}${tile('data-act="flags"', fl, 'Flagged', !fl, 'green')}</div>
<section class="block"><h2>By area</h2>${trio()}<div class="areas">${AREAS.map(a => {
      const items = inPractice(bank.area.get(a.id).items), done = items.filter(x => S.q[x.id]?.n).length, sec = M.secure(S, a.id);
      return `<button class="area-card" data-area="${a.id}" data-act="go" data-to="area-${a.id}"><span class="badge">${icon(a.id)}</span><span class="t">${a.name}</span><span class="pc"><span>Secure</span><span>${Math.round(sec * 100)}%</span></span>${beads(sec)}<span class="s">${done ? `${done} of ${items.length} seen` : `${items.length} questions`}</span></button>`;
    }).join('')}</div></section>
<section class="block"><h2>Look it up</h2><div class="rows">${bank.words.length ? look('words', 'Law dictionary', `${bank.words.length} words in plain English`) : ''}${bank.sides.length ? look('sides', 'Side by side', 'Things that are easy to mix up') : ''}${look('figures', 'Figures', 'Time limits, majorities and amounts')}${look('sums', 'Sums', 'Worked line by line')}${look('traps', 'Common mistakes', 'One for every topic')}${look('notes', 'Your notes', mine ? `On ${plural(mine, 'topic')}` : 'Add them from any topic’s key rules')}</div></section></div></div>`,
    mount: () => {
      const f = $('#find');
      f.addEventListener('input', () => { term = f.value.trim(); $('#found').innerHTML = found(); $('#browse').hidden = !!term; $('.clear').hidden = !term; count(); });
      f.addEventListener('keydown', e => { if (e.key === 'Enter') f.blur(); });
    },
    retap: () => { if (term) clear(); },
  };
}
/** How many topics there are, how many are strong and how many haven't been started. */
function trio() {
  const v = [...M.outcomes(S).values()], strong = v.filter(o => M.label(o) === 'strong').length, none = v.filter(o => !o.n).length;
  return `<dl class="trio"><div class="sky"><dd>${v.length}</dd><dt>Topics</dt></div><div class="green"><dd>${strong}${strong ? '<span class="pop" aria-hidden="true">🎉</span>' : ''}</dd><dt>Strong</dt></div><div class="dash"><dd>${none}</dd><dt>To start</dt></div></dl>`;
}
function clear() { term = ''; const f = $('#find'); f.value = ''; f.dispatchEvent(new Event('input')); }
let counting = 0;
/** Read out how many results there are once the typing stops. */
function count() { clearTimeout(counting); counting = setTimeout(() => { const n = $$('#found .row').length; if (term.length > 1) say(n ? plural(n, 'result') : 'Nothing found'); }, 700); }
/** What people say, and what the law calls it. */
const LAW = { __proto__: null, refund: 'recover', sack: 'dismissal', sacked: 'dismissal', sacking: 'dismissal', fired: 'dismissal', firing: 'dismissal', 'laid off': 'redundancy', 'lay off': 'redundancy', layoff: 'redundancy', boss: 'employer', ceo: 'managing director', lawyer: 'solicitor', jail: 'prison', steal: 'theft', stealing: 'theft', illegal: 'unlawful', verbal: 'oral', spoken: 'oral', 'by law': 'bye law', bylaw: 'bye law', 'insider trading': 'insider dealing', 'close down': 'winding up', 'closing down': 'winding up', 'shut down': 'winding up', 'buy back': 'bought back', 'buying back': 'bought back', buyback: 'bought back', scam: 'fraud', cheat: 'fraud', leaves: 'retire', leaving: 'retire', cheap: 'discount', 'small print': 'exclusion clause', 'fine print': 'exclusion clause', bust: 'insolvent', quit: 'resign', quits: 'resign', staff: 'employee' };
const SMALL = new Set('a an and are be by can do does for get how i if in is it long many much my of on or the to what when where which who with without'.split(' '));
const plain = s => s.toLowerCase().replace(/'/g, '’').replace(/[\s-]/g, ' '); // the same length as what goes in
let texts = '';
/** The longest start of a word, five letters or more, that anything here begins with. So "suspicious" finds "suspicion". */
function stem(w) {
  texts ||= ' ' + plain([...bank.words.flatMap(x => [x.t, ...(x.also || []), x.d]), ...bank.los.flatMap(l => [l.title, l.intro, ...l.points, ...l.cases.flatMap(c => [c.n, c.f, c.r])])].join(' ')).replace(/[^\p{L}\p{N}%£ ]+/gu, ' ');
  for (let n = w.length; n >= Math.min(w.length, 5); n--) if (texts.includes(' ' + w.slice(0, n))) return w.slice(0, n);
  return '';
}
function found() {
  if (term.length < 2) return term ? '<p class="muted gap-t">Keep typing…</p>' : '';
  const line = t => `<p class="muted gap-t">${t}</p>`, q = plain(term).replace(/ +/g, ' ');
  // As typed first, then with everyday words changed into the law's.
  const said = Object.keys(LAW).filter(k => ` ${q} `.includes(` ${k} `)).sort((x, y) => y.length - x.length)[0], law = said && ` ${q} `.replace(` ${said} `, ` ${LAW[said]} `).trim();
  for (const [want, note] of [[q, ''], [law, line(`The law’s word is “${LAW[said]}”.`)]]) {
    const r = want && (results([want], true) || results([want], false));
    if (!r) continue;
    const more = r.topics.length < 3 ? closest(want).filter(l => !r.topics.includes(l)).slice(0, 5) : [];
    return note + r.html + section(r.topics.length ? 'These may help too' : 'Topics', more.map(l => topicHit(l)));
  }
  // Not in those words: the topics that have most of them, and whatever else has every one.
  const near = [...new Set(content(law || q).map(stem).filter(Boolean))], some = results(near, true, closest(law || q).slice(0, 8));
  return some ? line(`Nothing says exactly “${esc(term)}”. These come closest.`) + some.html : line(`Nothing matches “${esc(term)}”. Try ${q.includes(' ') ? 'one word' : 'another word'}, such as “offer” or “dividend”.`);
}
/** The words that carry the meaning of what was typed. */
const content = q => [...new Set(q.split(' ').filter(w => w.length > 1 && !SMALL.has(w)))];
let pages = null;
/** Topics that have most of the words, although not side by side, best first. A word in the title counts for more, and so does a rare word. */
function closest(q) {
  const want = content(q).map(w => [w, w.replace(/(’s|s)$/, ''), w.replace(/ies$/, 'y'), w.replace(/(?<=.{5})(ed|ing|ance|al|ion)$/, '')]);
  if (want.length < 2) return [];
  const flat = (...t) => ` ${plain(t.join(' ')).replace(/[^\p{L}\p{N}’%£ ]+/gu, ' ')}`, has = (text, forms) => forms.some(f => text.includes(` ${f}`));
  pages ||= bank.los.map(l => ({ l, title: flat(l.title), all: flat(l.title, l.intro, ...l.points, ...l.numbers.map(n => n.k)) }));
  const worth = want.map(w => Math.log(1 + pages.length / (1 + pages.filter(p => has(p.all, w)).length)));
  const found = pages.map(p => [want.reduce((n, w, i) => n + worth[i] * (has(p.title, w) ? 4 : has(p.all, w) ? 1 : 0), 0), p]).sort((x, y) => y[0] - x[0]);
  return found.filter(([score, p]) => score > found[0][0] * .4 && (want.some(w => has(p.title, w)) || want.length > 2 && want.every(w => has(p.all, w)))).map(x => x[1].l);
}
const section = (name, rows) => (rows.length ? `<section class="block"><h2>${name}</h2><div class="rows">${rows.join('')}</div></section>` : '');
const hitRow = (what, t, s) => `<button class="row" ${what}><span class="t">${t}</span><span class="s">${s}</span><span class="r">${icon('next')}</span></button>`;
const topicHit = (l, t = esc(l.title), s = esc(bank.area.get(l.id[0]).name)) => hitRow(`data-act="go" data-to="point-${l.id}"`, t, s);
/** Everything that has all of these words, as { html, topics }, or nothing. topics: show these instead of looking for them. front: only match the start of a word, so that "VAT" doesn't find "novation". */
function results(want, front, topics) {
  if (!want.length) return null;
  // "For example" is all over the place, and it isn't what somebody typing "exam" is after.
  const at = (s, q) => { s = plain(s); for (let i = s.indexOf(q); i >= 0; i = s.indexOf(q, i + 1)) if ((!front || !/[\p{L}\p{N}]/u.test(s[i - 1] || ' ')) && !(s.startsWith('example', i) && q.length < 7)) return i; return -1; };
  const hit = s => want.every(q => at(s, q) >= 0), starts = s => at(s, want[0]) === 0 && hit(s), some = s => want.some(q => at(s, q) >= 0);
  const mk = s => { let out = '', from = 0; for (const [i, n] of want.map(q => [at(s, q), q.length]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0])) if (i >= from) { out += esc(s.slice(from, i)) + `<mark>${esc(s.slice(i, i + n))}</mark>`; from = i + n; } return out + esc(s.slice(from)); };
  const rank = (list, ...tests) => list.map(x => [tests.findIndex(t => t(x)), x]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).slice(0, 12).map(x => x[1]);
  const words = rank(bank.words, w => starts(w.t), w => [w.t, ...(w.also || [])].some(hit), w => hit(w.d), w => hit(`${w.t} ${w.d}`));
  const figs = l => l.numbers.map(n => `${n.k}: ${n.v}`), los = topics?.length ? topics : rank(bank.los, l => hit(l.title), l => l.points.some(hit), l => figs(l).some(hit), l => hit(l.intro), l => hit([l.title, l.intro, ...l.points, ...figs(l)].join(' ')));
  const cases = rank(bank.los.flatMap(l => l.cases.map((c, i) => ({ c, at: `${l.id}/${i}` }))), x => hit(x.c.n), x => hit(x.c.r) || hit(x.c.f), x => hit(`${x.c.f} ${x.c.r}`));
  const sides = rank(bank.sides, x => hit(x.title), x => (x.cols || []).some(hit));
  const html = section('In this app', PAGES.filter(([, t, , more]) => hit(t) || hit(more)).map(([to, t, s]) => hitRow(`data-act="go" data-to="${to}"`, mk(t), s)))
    + section('Words', words.map(w => hitRow(`data-act="word" data-w="${bank.words.indexOf(w)}"`, mk(w.t), mk(w.d))))
    + section('Topics', los.map(l => { const pt = hit(l.title) ? '' : [...l.points, ...figs(l), l.intro].find(hit) || [...l.points, ...figs(l)].find(some) || ''; return topicHit(l, mk(l.title), pt ? mk(pt) : undefined); }))
    + section('Your notes', bank.los.filter(l => hit(ownNote(l.id))).map(l => hitRow(`data-act="go" data-to="point-${l.id}"`, esc(l.title), mk(ownNote(l.id)))))
    + section('Side by side', sides.map(x => hitRow(`data-act="go" data-to="side-${x.id}"`, mk(x.title), esc(x.intro))))
    + section('Cases', cases.map(({ c, at }) => hitRow(`data-act="case" data-c="${at}"`, mk(c.n), mk(hit(c.n) || hit(c.r) ? c.r : c.f))));
  return html && { html, topics: los };
}
/** The app's own pages: where, name, what is there, and other words that should find it. */
const PAGES = [
  ['exam', 'How the exam works', 'Timing, kinds of question and what to bring', 'exam, pass mark, section A, section B, calculator, ID, results'],
  ['mocks', 'Mocks', 'Four full papers and a short test', 'mock exam, practice paper, test, timed'],
  ['figures', 'Figures', 'Time limits, majorities and amounts', 'numbers, deadlines, days, percentages'],
  ['sums', 'Sums', 'Worked line by line', 'calculate, calculation, worked example, working, maths'],
  ['traps', 'Common mistakes', 'One for every topic', 'traps'],
  ['cards', 'Flashcards', 'Words, figures and cases', 'cards'],
  ['settings', 'Settings', 'Exam date, daily goal, text size and colours', 'dark mode, exam date, goal, text size, reset'],
  ['backup', 'Back up and restore', 'Save a copy of your results, or bring one back', 'backup, save, copy, new phone'],
];
const topicLink = lo => `<button class="link" data-act="go" data-to="point-${lo}">${icon('book')}<span>${esc(bank.lo.get(lo).title)}</span></button>`;
act.practise = {
  ...starters, clear,
  word: b => { const w = bank.words[+b.dataset.w]; sheet(w.t, `<p>${esc(w.d)}</p>${topicLink(w.lo)}`); },
  case: b => { const [lo, i] = b.dataset.c.split('/'), c = bank.lo.get(lo).cases[+i]; sheet(c.n, `<p class="muted gap-b">${esc(c.f)}</p><p>${esc(c.r)}</p>${topicLink(lo)}`); },
};

/* ---- one area ---- */
const opt = () => ({ n: 10, type: 'all', source: 'mix', ...S.set.opt });
const kindText = (o, n) => (o.type === '1' ? 'one-mark question' : o.type === '2' ? 'two-mark question' : o.type === 'scenario' ? 'scenario' : 'question') + (n === 1 ? '' : 's');
const optText = (o, n) => [n, kindText(o, n), o.source === 'new' ? 'you haven’t seen' : o.source === 'missed' ? 'you got wrong' : ''].filter(Boolean).join(' ');
export function area(id) {
  const a = bank.area.get(id);
  if (!a) return { redirect: 'practise' };
  const v = M.outcomes(S), mine = a.los.map(l => v.get(l.id)), n = mine.reduce((k, o) => k + o.n, 0), right = mine.reduce((k, o) => k + o.right, 0), sec = M.secure(S, id), o = opt(), have = Math.min(o.n, M.poolSize(S, { ...o, area: id }));
  return {
    tab: 'practise', title: a.name,
    top: topbar({ to: 'practise', label: 'Back to Practise', title: a.name }),
    html: `<div class="pad"><section class="lead-card" data-area="${id}"><span class="badge">${icon(id)}</span><header class="head"><h1>${a.name}</h1><p>${n ? `${plural(n, 'answer')} so far, ${Math.round(right / n * 100)}% right.` : 'Not started yet. Read a topic’s key rules first, or go straight in.'}</p></header>
${beads(sec)}<p class="small gap-xs gap-b">${pct(sec)}</p>
<button class="btn" data-act="go-area" ${have ? '' : 'disabled'}>${have ? `Practise ${optText(o, have)}` : o.source === 'missed' ? `No ${kindText(o)} to put right here` : `No new ${kindText(o)} left here`}</button><div class="mid-row"><button class="link" data-act="options">${icon('tune')}Choose the questions</button></div></section>
${Object.entries(a.subs).map(([s, name]) => `<section class="block"><h2>${name}</h2><div class="path">${mine.filter(x => x.id.startsWith(s)).map(topicRow).join('')}</div></section>`).join('')}</div>`,
  };
}
act.area = {
  'go-area': () => { const o = { ...opt(), area: here.args[0] }; begin(M.choose(S, o), bank.area.get(o.area).name, o); },
  options: () => {
    const o = opt(), id = here.args[0];
    const seg = (k, list) => `<div class="chips">${list.map(([v, t]) => `<button class="chip" data-k="${k}" data-v="${v}" aria-pressed="${String(o[k]) === v}">${t}</button>`).join('')}</div>`;
    const d = sheet('Choose the questions', `<h3>How many</h3>${seg('n', [['10', '10'], ['20', '20'], ['30', '30'], ['999', 'All']])}<h3 class="gap-t">Kind</h3>${seg('type', [['all', 'Everything'], ['1', '1 mark'], ['2', '2 marks'], ['scenario', 'Scenarios']])}<h3 class="gap-t">Which ones</h3>${seg('source', [['mix', 'New ones first'], ['new', 'Only new'], ['missed', 'Only mistakes']])}<p class="muted gap-t" id="avail" role="status"></p>`, { foot: '<button class="btn" data-x="ok">Done</button>', onClose: () => { if (here.name === 'area') render({ keep: true }); } });
    const avail = () => { const n = M.poolSize(S, { ...o, area: id }); $('#avail', d).textContent = n ? `${plural(n, 'question')} available.` : 'None left of this kind.'; };
    avail();
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-k]');
      if (b) { o[b.dataset.k] = b.dataset.k === 'n' ? +b.dataset.v : b.dataset.v; S.set.opt = { ...o }; save(); $$(`[data-k=${b.dataset.k}]`, d).forEach(x => x.setAttribute('aria-pressed', x === b)); avail(); }
      if (e.target.closest('[data-x]')) closeSheet();
    });
  },
};

/* ---- one topic ---- */
export function point(id) {
  const l = bank.lo.get(id);
  if (!l) return { redirect: 'practise' };
  const o = M.outcomes(S).get(id), a = bank.area.get(id[0]), n = Math.min(10, M.poolSize(S, { lo: id })), fresh = M.poolSize(S, { lo: id, source: 'new' }), cards = M.cardPool({ lo: id }).length;
  const nxt = bank.los[bank.los.indexOf(l) + 1], practise = `<button class="btn" data-act="go-point" ${n ? '' : 'disabled'}>Practise ${plural(n, 'question')}</button>`;
  return {
    tab: 'practise', title: l.title,
    top: topbar({ to: `area-${a.id}`, label: 'Back', note: `${a.name}, ${id}`, title: l.title }),
    html: `<div class="pad"><section class="lead-card" data-area="${a.id}"><span class="badge">${icon(a.id)}</span><header class="head"><h1>${esc(l.title)}</h1><p>${stateTag(o)}${o.n ? `<span class="after">${o.right} of ${o.n} right, ${when(o.last)}</span>` : ''}</p></header>
<div class="btns flow">${practise}${cards ? `<button class="btn soft fit" data-act="deck">${plural(cards, 'card')}</button>` : ''}</div>
<p class="small gap-s">${fresh ? `${fresh} you haven’t seen` : 'You’ve seen every question on this'}</p></section>
<section class="block"><h2>Key rules</h2>${notesHTML(l)}</section>
<div class="gap-t">${practise}</div>
${nxt ? `<section class="block"><h2>Next topic</h2><div class="path">${topicRow(M.outcomes(S).get(nxt.id))}</div></section>` : ''}</div>`,
  };
}
act.point = {
  'go-point': () => { const o = { lo: here.args[0], n: 10 }; begin(M.choose(S, o), bank.lo.get(o.lo).title, o); },
  deck: () => deal({ lo: here.args[0] }, bank.lo.get(here.args[0]).title),
};
