// The question bank: loading and lookups. Read-only once loaded.
export const AREAS = [
  { id: 'A', name: 'The legal system', subs: { A1: 'Law and the courts', A2: 'Sources of law' } },
  { id: 'B', name: 'Contract and tort', subs: { B1: 'Forming a contract', B2: 'Contract terms', B3: 'Breach and remedies', B4: 'Tort and professional negligence' } },
  { id: 'C', name: 'Employment', subs: { C1: 'The employment contract', C2: 'Dismissal and redundancy' } },
  { id: 'D', name: 'Business organisations', subs: { D1: 'Agency', D2: 'Partnerships', D3: 'Companies and legal personality', D4: 'Forming a company' } },
  { id: 'E', name: 'Capital and finance', subs: { E1: 'Share capital', E2: 'Loan capital', E3: 'Capital maintenance and dividends' } },
  { id: 'F', name: 'Running a company', subs: { F1: 'Directors', F2: 'Secretary and auditors', F3: 'Meetings and resolutions' } },
  { id: 'G', name: 'Insolvency', subs: { G1: 'Liquidation and administration' } },
  { id: 'H', name: 'Fraud and crime', subs: { H1: 'Corporate crime' } },
];

export const bank = { version: '', items: [], byId: new Map(), los: [], lo: new Map(), byLo: new Map(), cards: [], area: new Map(), words: [], sides: [] };

export function build(data) {
  bank.version = data.version;
  bank.items = data.items;
  bank.los = data.los;
  bank.byId = new Map(data.items.map(x => [x.id, x]));
  bank.lo = new Map(data.los.map(x => [x.id, x]));
  bank.byLo = new Map(data.los.map(x => [x.id, []]));
  for (const x of bank.items) {
    x.area = x.id[0] === 'S' ? x.id[2] : x.id[0];
    x.los = [...new Set(x.parts.map(p => p.lo))];
    x.m = x.parts.reduce((n, p) => n + p.m, 0);
    x.exam = !x.text && /\bNOT\b|\(1\)/.test(x.parts[0].q); // the exam's own styles: "which is NOT", "1 and 3 only"
    for (const l of x.los) bank.byLo.get(l)?.push(x);
  }
  bank.area = new Map(AREAS.map(a => {
    const los = bank.los.filter(l => l.id[0] === a.id);
    const items = bank.items.filter(x => x.area === a.id);
    return [a.id, { ...a, los, items }];
  }));
  bank.words = data.words || [];
  bank.sides = data.sides || [];
  // Each word, figure and case doubles as a flashcard. A case that matters for two topics makes
  // two cards, and both say which topic they are about.
  const seen = new Map();
  bank.cards = [];
  for (const w of bank.words) if (bank.lo.has(w.lo)) add('w', w.t, w.d, '', bank.lo.get(w.lo));
  for (const l of bank.los) {
    for (const c of l.numbers) add('n', c.k, c.v, '', l);
    for (const c of l.cases) add('c', c.n, c.r, c.f, l);
  }
  function add(kind, front, back, more, l) {
    const name = kind + ':' + front.toLowerCase().replace(/[^a-z0-9]+/g, '-'), twin = seen.get(name);
    if (twin?.back === back) return;
    const card = { id: twin ? `${name}@${l.id}` : name, kind, front, back, more, lo: l.id };
    if (twin) { card.on = l.title; twin.on ||= bank.lo.get(twin.lo).title; }
    seen.set(name, card);
    bank.cards.push(card);
  }
  return bank;
}

export async function load() {
  const r = await fetch('data/bank.json');
  if (!r.ok) throw new Error('bank ' + r.status);
  return build(await r.json());
}
