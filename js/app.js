import { load as loadBank } from './bank.js';
import { S, load as loadState, save, flush, protect, listen, catchUp, exportText, wipe } from './store.js';
import { $, toast, ask } from './ui.js';
import { dayKey, refit } from './model.js';
import { views, start, render, here } from './router.js';
import * as screens from './screens.js';
import * as player from './player.js';
import * as mock from './mock.js';

const { today, practise, area, point, cards, deck, progress, settings, backup, install, welcome } = screens;
const { play, done, look } = player;
const { mocks, mock: mockIntro, sit, result, review } = mock;
Object.assign(views, { today, practise, area, point, cards, deck, progress, settings, backup, install, welcome, play, done, look, mocks, mock: mockIntro, sit, result, review });

(async () => {
  try {
    await Promise.all([loadBank(), loadState()]);
  } catch (e) {
    $('#main').innerHTML = '<div class="boot"><p>The questions didn’t load. Check your connection, then try again.</p><button class="btn auto" id="retry">Try again</button></div>';
    $('#retry').onclick = () => location.reload();
    return;
  }
  worker(); // first, so that a fix can arrive even if something below goes wrong
  const redo = refit(S);
  try { start(); } catch (e) { console.error(e); return rescue(); }
  if (redo) toast(`${redo === 1 ? 'One question' : `${redo} questions`} in your mock ${redo === 1 ? 'has' : 'have'} been corrected. Please answer ${redo === 1 ? 'it' : 'them'} again.`, { ms: 7000 });
  if (S.set.setup) protect();
  listen({
    broken: () => toast('Your answers aren’t being saved. Free up some space on this phone.', { ms: 8000 }),
    changed: () => { refit(S); render({ keep: true }); toast('Updated with your answers from another window.'); },
  });
})();

/** Shown if the first screen can't be drawn, so there is always a way to keep the results and carry on. */
function rescue() {
  $('#main').innerHTML = '<div class="boot"><p>Something in your saved results is stopping the app from opening. Copy them somewhere safe first, then start again.</p><button class="btn auto" id="r-copy">Copy my results</button><button class="btn soft auto" id="r-load">Try again</button><button class="link" id="r-wipe">Start again with nothing saved</button></div>';
  $('#r-copy').onclick = async () => { try { await navigator.clipboard.writeText(exportText()); toast('Copied. Paste them into a note to keep them.'); } catch { toast('Copying didn’t work.'); } };
  $('#r-load').onclick = () => location.reload();
  $('#r-wipe').onclick = async () => { if (await ask({ title: 'Erase all results?', text: 'You can’t undo this.', yes: 'Erase everything', danger: true })) { wipe(); await flush(); location.replace('./'); } };
}

addEventListener('pagehide', () => flush());

/* An installed app is put aside and picked up again rather than reloaded, so bring the screen up to date. */
let drawn = dayKey();
function freshen() {
  if (document.hidden || !here.name) return;
  const newer = catchUp(), newDay = dayKey() !== drawn;
  drawn = dayKey();
  if (newer) refit(S);
  if (newer || (newDay && !$('#main').classList.contains('full'))) render({ keep: true });
}
document.addEventListener('visibilitychange', freshen);
addEventListener('pageshow', freshen);
addEventListener('storage', e => { if (e.key === 'lw.rev') freshen(); });
setInterval(freshen, 30000);

/* Offline copy and updates. A new version waits until the student is between questions. */
async function worker() {
  if (!('serviceWorker' in navigator)) return;
  let reloading = false;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloading) { reloading = true; location.reload(); } });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const offer = () => {
      if (!reg.waiting || !navigator.serviceWorker.controller) return;
      if (['play', 'sit', 'deck'].includes(here.name) || $('dialog[open]')) return addEventListener('hashchange', offer, { once: true });
      toast('A new version is ready.', { label: 'Update', act: () => reg.waiting?.postMessage('update') });
    };
    if (reg.waiting && had && here.name === 'today') return reg.waiting.postMessage('update'); // just opened, so switch straight away
    offer();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch { /* still works online */ }
}
