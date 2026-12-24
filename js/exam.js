// The real exam: how the time divides, how to read each kind of question, and what to bring.
import { esc, icon, topbar, toast } from './ui.js';
import { bank } from './bank.js';
import { versus, ownNote } from './parts.js';

const PARTS = {
  cols: ['Section\u00a0A', 'Section\u00a0B'],
  rows: [
    ['What it is', '45 short questions, worth 1 or 2 marks each', '5 scenarios, worth 6 marks each'],
    ['Marks', '70', '30'],
    ['Time to allow', '84 minutes', '36 minutes, about 7 for each'],
    ['If you’re half right', 'No marks', 'Half the marks for that task'],
  ],
};
const PACE = { rows: [['90 min', 'Around question 16'], ['60 min', 'Around question 32'], ['36 min', 'All 45 short questions done'], ['15 min', 'Three scenarios done, two to go']] };
const KINDS = [
  ['Which is NOT…', 'Say true or false to each choice. The odd one out is your answer.'],
  ['1 and 3 only', 'Decide on each statement by itself first. Then find the choice that matches.'],
  ['Choose two', 'In Section A you need both to get the marks. Check each one as if it were the only answer.'],
  ['True or false', 'Judge each statement on its own. One being true tells you nothing about the next.'],
  ['Scenarios', 'Read the task before the facts. Then look for the fact that decides it, such as a date, the type of company, or what somebody knew.'],
];
const STUCK = [
  'Do the quick ones first. Flag the rest and come back to them.',
  'Rule out the choices you know are wrong, then pick from what’s left.',
  'Look twice at words like only, must, always and not. They often decide the answer.',
  'Never leave a blank. A wrong answer costs nothing.',
];
const BRING = [
  'Photo ID, such as a passport or driving licence. It has to be the original and in date. A copy, or a picture on your phone, isn’t accepted.',
  'A calculator if you want one. It must be silent and cordless, and it can’t print or show words or graphs.',
  'Water in a small clear bottle with the label taken off.',
  'No paper of your own. Ask for scrap paper when you’re there.',
  'Turn your phone and smart watch off, and tell the staff you have them. They’ll say where to put them.',
  'Check your booking for when to arrive.',
];
const SPECIMEN = 'https://specimen.accaglobal.com/fls.html';
const list = xs => `<ul class="rules">${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
const block = (title, body) => `<section class="block"><h2>${title}</h2>${body}</section>`;
const row = (to, t, s) => `<button class="row" data-act="go" data-to="${to}"><span class="t">${t}</span><span class="s">${s}</span><span class="r">${icon('next')}</span></button>`;

/** ACCA's own specimen, which needs a computer. So the link can be sent on, as well as opened. */
export const realScreens = () => `<p class="muted">ACCA has a specimen LW exam on its website, with answers. Try it once on a computer, so nothing about the screens surprises you. Choose LW(ENG), and let the page open a new window.</p><div class="links"><button class="link" data-act="send">${icon('share')}<span>Send the link to your computer</span></button><a class="link" href="${SPECIMEN}" target="_blank" rel="noopener">${icon('next')}<span>Open it here</span></a></div>`;
export async function sendLink() {
  try { if (navigator.share) await navigator.share({ title: 'ACCA specimen LW exam', url: SPECIMEN }); else { await navigator.clipboard.writeText(SPECIMEN); toast('Link copied.'); } } catch (e) { if (e.name !== 'AbortError') toast('That didn’t work. Open the page here and send it from there.'); }
}

/** What to look over at the very end. */
export const lastLook = () => row('figures', 'Figures', 'Time limits, majorities and amounts') + row('sides', 'Side by side', 'Things that are easy to mix up') + row('traps', 'Common mistakes', 'One for every topic') + (bank.los.some(l => ownNote(l.id)) ? row('notes', 'Your notes', 'What you’ve written, topic by topic') : '');
export const examRow = () => row('exam', 'How the exam works', 'Timing, kinds of question and what to bring');

export function exam() {
  return {
    tab: 'mocks', title: 'How the exam works',
    top: topbar({ to: 'mocks', label: 'Back', title: 'How the exam works' }),
    html: `<div class="pad"><header class="head"><h1>How the exam works</h1><p>Two hours, 100 marks, and 50 to pass. That’s 1.2 minutes for each mark.</p></header>
<div class="side">${versus(PARTS, 'h2')}</div>
${block('Are you on time?', `<p class="muted gap-b">How far you should be when this much time is left.</p>${versus(PACE)}`)}
${block('Each kind of question', `<p class="muted">Questions test the rules and how they apply. You won’t be asked for the names of cases, their dates or section numbers.</p><dl class="defs">${KINDS.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>`)}
${block('When you’re stuck', list(STUCK))}
${block('See the real screens', realScreens())}
${block('The evening before', `<p class="muted">Nothing new now. Look over these, then get some sleep.</p><div class="rows gap-t">${lastLook()}</div>`)}
${block('On the day', `${list(BRING)}<p class="small muted gap-t">From ACCA’s exam rules, checked in December 2026. Your exam centre may add its own.</p>`)}
${block('Your result', '<p>A provisional result comes up on the screen as soon as you finish. ACCA then takes up to 72 hours to add it to your record in MyACCA.</p>')}</div>`,
  };
}
