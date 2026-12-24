// Starts the app, keeps it up to date and brings it back to life when it is picked up again.
import { load as loadBank, bank } from './bank.js';
import { S, load as loadState, save, flush, protect, listen, catchUp, exportText, wipe, keepToday } from './store.js';
import { $, toast, ask } from './ui.js';
import { dayKey, refit, toggleFlag } from './model.js';
import { views, act, start, render, here } from './router.js';
import { showNotes, showFacts, jot } from './question.js';
import { toggleTerm, setFlag } from './parts.js';
import { play, done, look, query } from './player.js';
import { mocks, mock, sit, result, review } from './mock.js';
import { today } from './today.js';
import { practise, area, point } from './practise.js';
import { words, sides, side, figures, sums, traps, notes, cards, deck } from './revise.js';
import { exam, sendLink } from './exam.js';
import { progress } from './progress.js';
import { settings, backup, install, welcome } from './settings.js';

Object.assign(views, { today, practise, area, point, words, sides, side, figures, sums, traps, notes, cards, deck, progress, settings, backup, install, welcome, play, done, look, mocks, mock, sit, result, review, exam });
Object.assign(act.all, {
  notes: b => showNotes(b.dataset.lo),
  jot: b => jot(b.dataset.lo, () => { render({ keep: true }); $(`#main [data-act=jot][data-lo="${b.dataset.lo}"]`)?.focus({ preventScroll: true }); }),
  facts: b => showFacts(bank.byId.get(b.dataset.id)),
  term: toggleTerm,
  send: sendLink,
  query: b => query(b.dataset.id),
  flag: b => { const on = toggleFlag(S, b.dataset.id); save(); setFlag(b, on); toast(on ? 'Flagged. Find it under Practise.' : 'Flag removed.'); },
});

(async () => {
  try {
    await Promise.all([loadBank(), loadState()]);
  } catch (e) {
    console.error(e);
    $('#main').innerHTML = '<div class="boot"><p>The questions didn’t load. Check your connection, then try again.</p><button class="btn auto" id="retry">Try again</button></div>';
    $('#retry').onclick = lwAgain;
    return;
  }
  worker(); // first, so that a fix can arrive even if something below goes wrong
  const redo = refit(S);
  try {
    // The sign on the opening screen travels to its place on Today.
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) await document.startViewTransition(start).updateCallbackDone; else start();
  } catch (e) { console.error(e); return rescue(); }
  if (redo) toast(`${redo === 1 ? 'One question' : `${redo} questions`} in your mock ${redo === 1 ? 'has' : 'have'} been corrected. Please answer ${redo === 1 ? 'it' : 'them'} again.`, { ms: 7000 });
  if (S.set.setup) protect();
  listen({
    broken: () => toast('Your answers aren’t being saved. Free up some space on this phone.', { ms: 8000 }),
    changed: why => { refit(S); render({ keep: true }); if (why === 'window') toast('Updated with your answers from another window.'); },
  });
})();

/** Shown if the first screen can't be drawn, so there is always a way to keep the results and carry on. */
function rescue() {
  $('#main').innerHTML = '<div class="boot"><p>Something went wrong and this screen didn’t open. Your results are still on this phone. Save a copy of them, then try again.</p><button class="btn auto" id="r-save">Save my results</button><button class="btn soft auto" id="r-load">Try again</button><button class="link" id="r-wipe">Start again with nothing saved</button></div>';
  $('#r-save').onclick = async () => {
    const file = new File([exportText()], `lw-practice-backup-${dayKey()}.json`, { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }); else { await navigator.clipboard.writeText(exportText()); toast('Copied. Paste it into a note to keep it.'); } } catch (e) { if (e.name !== 'AbortError') toast('That didn’t work. Please try again.'); }
  };
  $('#r-load').onclick = lwAgain;
  $('#r-wipe').onclick = async () => { if (await ask({ title: 'Erase all results?', text: 'You can’t undo this.', yes: 'Erase everything', danger: true })) { wipe(); await flush(); location.replace('./'); } };
}

addEventListener('pagehide', () => flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

/* An installed app is put aside and picked up again rather than reloaded, so bring the screen up to date. */
let drawn = dayKey();
function freshen() {
  if (document.hidden || !here.name) return;
  const newer = catchUp(), newDay = dayKey() !== drawn;
  drawn = dayKey();
  if (newer) refit(S);
  if (newDay) keepToday(); // an installed app can stay open for days
  if (newer || (newDay && !$('#main').classList.contains('full'))) render({ keep: true });
}
document.addEventListener('visibilitychange', freshen);
addEventListener('pageshow', freshen);
addEventListener('storage', e => { if (e.key === 'lw.rev') freshen(); });
setInterval(freshen, 30000);

/* Offline copy and updates. A new version is taken when the app is opened or picked up again, never in the middle of something. */
async function worker() {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let reg = null, ctl = sw.controller, waiting = false;
  sw.addEventListener('controllerchange', () => { const first = !ctl; ctl = sw.controller; if (first) return; if (busy()) addEventListener('hashchange', () => location.reload(), { once: true }); else location.reload(); }); // the first time is only the new copy taking charge
  const busy = () => ['play', 'sit', 'deck', 'welcome'].includes(here.name) || !!$('dialog[open]');
  const swap = () => reg.waiting?.postMessage('update');
  /** now: the app has just been opened, so change over without asking. */
  const ready = now => {
    if (!reg?.waiting || !ctl) return;
    if (!busy()) return now ? swap() : toast('A new version is ready.', { label: 'Update', act: swap });
    if (!waiting) { waiting = true; addEventListener('hashchange', () => { waiting = false; ready(false); }, { once: true }); }
  };
  const check = async () => {
    try {
      const r = await sw.register('sw.js', { updateViaCache: 'none' }); // the phone can drop it, so ask each time
      if (r !== reg) { reg = r; r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(false); }); }); }
      else r.update().catch(() => {});
      ready(true);
    } catch { /* still works online */ }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  check();
}
