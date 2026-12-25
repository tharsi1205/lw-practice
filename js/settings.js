// Settings, backups, adding to the Home Screen and the first-run set-up.
import { bank } from './bank.js';
import { S, save, flush, look as applyLook, exportText, readBackup, restore, wipe, copies, storageBroken, protect } from './store.js';
import * as M from './model.js';
import { $, $$, esc, icon, sign, emo, sheet, closeSheet, ask, toast, when, plural, topbar, isIOS, installed, about, date, longDay } from './ui.js';
import { focusChips, tapFocus, tune } from './today.js';
import { showHow } from './progress.js';
import { go, act, render } from './router.js';

/** A date input that says what to do while it is empty (on iPhone the native one is a blank box). */
const dateBox = (id, value, min = '') => `<span class="datebox${value ? '' : ' empty'}"><input type="date" id="${id}" ${min ? `min="${min}"` : ''} value="${esc(value)}"></span>`;
addEventListener('input', e => { if (e.target.type === 'date') e.target.parentElement.classList.toggle('empty', !e.target.value); });
const row = (what, title, sub, right = '') => `<button class="row" ${what}><span class="t">${title}</span><span class="s">${sub}</span><span class="r">${right}${icon('next')}</span></button>`;
const choice = (name, k, list) => `<fieldset class="field"><legend>${name}</legend><div class="seg${list.length === 4 && isNaN(list[0][1]) ? ' four' : ''}" role="radiogroup" aria-label="${name}">${list.map(([v, t]) => `<button role="radio" data-act="set" data-k="${k}" data-v="${v}" aria-checked="${String(S.set[k]) === String(v)}">${t}</button>`).join('')}</div></fieldset>`;
const goals = M.GOALS.map(n => [n, String(n)]);

/* ---- Settings ---- */
export function settings() {
  const f = S.set.focus, studying = !f.length ? 'The whole syllabus' : f.map(a => bank.area.get(a).name).join(', ');
  return {
    tab: 'today', title: 'Settings',
    top: topbar({ to: 'today', label: 'Back', title: 'Settings' }),
    html: `<div class="pad"><header class="head"><h1>Settings${emo('⚙️')}</h1></header>
<div class="panel"><div class="field"><label for="exam">Exam date</label>${dateBox('exam', S.set.exam)}</div>
${choice('Daily goal, in questions', 'goal', goals)}
${choice('Appearance', 'theme', [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']])}
${choice('Text size', 'size', [[.92, 'Small'], [1, 'Normal'], [1.12, 'Large'], [1.25, 'Larger']])}</div>
<section class="block"><h2>Your studies</h2><div class="rows">${row('data-act="tune"', 'Daily session', `${S.set.size20 || 20} questions at a time. ${studying}.`)}${row('data-act="how"', 'How your progress is worked out', 'Weak, strong, secure and the estimated mark')}</div></section>
<section class="block"><h2>Your results</h2><div class="rows">${row('data-act="go" data-to="backup"', 'Back up and restore', S.backup ? `Last backup ${when(S.backup)}` : 'Never backed up')}${S.reports.length ? row('data-act="reports"', 'Problems you’ve noted', 'Copy them to pass on', S.reports.length) : ''}${installed() ? '' : row('data-act="go" data-to="install"', 'Add to Home Screen', 'Use it full screen and offline')}<button class="row" data-act="reset"><span class="t danger">Erase all results</span><span class="s">Start again from nothing</span><span class="r">${icon('next')}</span></button></div></section>
<section class="block"><h2>About</h2><div class="panel"><p>Practice for ACCA Corporate and Business Law (LW, English variant), written to the September 2026 to June 2027 syllabus. It uses the law as it stood on 31 August 2025, which is what ACCA examines in that period. Newer changes, such as the 2026 and 2027 employment reforms, are left out on purpose.</p><p class="gap-s">The questions are original and unofficial. This app isn’t connected with ACCA. It’s for exam study, not legal advice.</p><p class="small muted gap-s">${bank.items.filter(x => !x.text).length} questions and ${bank.items.filter(x => x.text).length} scenarios. Question set ${esc(bank.version)}.</p></div></section></div>`,
    mount: () => { $('#exam').addEventListener('change', e => { S.set.exam = e.target.value; save(); toast(e.target.value ? 'Exam date saved.' : 'Exam date cleared.'); }); },
  };
}
act.settings = {
  tune, how: showHow,
  set: b => { const { k, v } = b.dataset; S.set[k] = k === 'theme' ? v : +v; save(); if (k !== 'goal') applyLook(); render({ keep: true }); },
  reset: async () => { if (await ask({ title: 'Erase all results?', text: 'This deletes every answer, mock score, flashcard record and note you’ve written, and your exam date and daily goal. One last copy stays under “Back up and restore”, in case you change your mind.', yes: 'Erase everything', danger: true })) { wipe(); await flush(); go('welcome', true); } },
  reports: () => {
    const text = S.reports.map(r => `${r.id}: ${r.note || '(no note)'}`).join('\n');
    const d = sheet('Problems you’ve noted', `<p class="muted gap-b">Copy these and paste them into the chat where this app was made.</p><textarea readonly id="rep" aria-label="Problems you’ve noted">${esc(text)}</textarea>`, { foot: '<button class="btn soft" data-x="clear">Clear list</button><button class="btn" data-x="copy">Copy</button>' });
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-x]');
      if (b?.dataset.x === 'copy') { try { await navigator.clipboard.writeText('LW Practice, questions to check:\n' + text); b.textContent = 'Copied'; } catch { $('#rep', d).select(); b.textContent = 'Now copy the selected text'; } }
      if (b?.dataset.x === 'clear') { S.reports = []; save(); closeSheet(); render({ keep: true }); }
    });
  },
};

/* ---- backups ---- */
export function backup() {
  const ready = S.set.setup, name = ready ? 'Back up and restore' : 'Restore your results';
  return {
    tab: 'today', title: name, full: !ready,
    top: topbar({ to: ready ? 'settings' : 'welcome', label: 'Back', title: name }),
    html: `<div class="pad"><header class="head"><h1>${name}</h1><p>${ready ? 'Your results live only on this phone. Deleting the app deletes them, so save a copy now and then.' : 'Choose a backup you saved earlier, on this phone or another one.'}</p></header>
${ready ? `<button class="btn" data-act="save">Save a backup</button><p class="small muted gap-s gap-b">${S.backup ? `Last saved ${when(S.backup)}. ` : ''}Choose “Save to Files” to keep it in iCloud Drive.</p>` : ''}
<button class="btn ${ready ? 'soft' : ''}" data-act="pick-file">Restore from a backup</button><input type="file" id="file" accept=".json,application/json" hidden>
<div id="earlier"></div>
<section class="block"><h2>Storage on this phone</h2><p id="keep">Checking…</p></section></div>`,
    mount: async () => {
      $('#file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) fromFile(f); });
      const [ok, days] = await Promise.all([protect(), copies()]), keep = $('#keep');
      if (!keep) return;
      keep.textContent = storageBroken() ? 'Storage is blocked, so results aren’t being saved.' : !installed() && isIOS ? 'Safari can clear your results if you don’t open the app for seven days. Add it to your Home Screen, and save a backup.' : ok ? 'Protected. The phone won’t clear your results to free up space.' : 'Working, but the phone may clear your results if it runs very low on space. Save a backup to be safe.';
      earlier = days;
      if (days.length) $('#earlier').innerHTML = `<section class="block"><h2>Earlier copies</h2><p class="muted gap-b">The app keeps a copy from each of the last seven days you used it, as it was when you opened it. It also keeps what a restore or an erase replaced.</p><div class="rows">${days.map((c, i) => row(`data-act="earlier" data-i="${i}"`, longDay(c.t), `${plural(M.answered(c.state() || { days: {} }), 'question')} answered, saved at ${new Date(c.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`)).join('')}</div></section>`;
    },
  };
}
let earlier = [];
async function fromFile(f) {
  const b = readBackup(await f.text());
  if (b.problem === 'newer') return ask({ title: 'This backup needs a newer app', text: 'It was saved by a later version of LW Practice. Close the app, open it again with a connection so it can update, then try once more.', yes: 'OK', no: '' });
  if (b.problem && /^lw-practice-backup/.test(f.name)) return ask({ title: 'This backup cannot be read', text: 'Part of it is missing. It may not have finished downloading. Open it once in the Files app, then try again, or choose an older backup.', yes: 'OK', no: '' });
  if (b.problem) return ask({ title: 'That file isn’t a backup', text: 'Choose a file whose name starts with “lw-practice-backup”.', yes: 'OK', no: '' });
  putBack(b.state, b.saved ? `, saved ${new Date(b.saved).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : '');
}
async function putBack(state, from) {
  const here = M.answered(S), text = `That copy has ${plural(M.answered(state), 'question')} answered${from}. ${here ? `This phone has ${here.toLocaleString('en-GB')}. They’ll be replaced, and so will your notes. The app keeps a copy of them, so you can undo this.` : ''}`;
  if (!await ask({ title: here ? 'Replace your results?' : 'Restore these results?', text, yes: 'Restore', danger: !!here })) return;
  restore(state); M.refit(S); S.set.setup = true; save(); await flush();
  toast('Results restored.'); go('today');
}
let sharing = false;
act.backup = {
  save: async () => {
    if (sharing) return; // the share sheet is already open
    const name = `lw-practice-backup-${M.dayKey()}.json`, file = new File([exportText()], name, { type: 'application/json' });
    const done = () => { S.backup = Date.now(); save(); toast('Backup saved.'); render({ keep: true }); };
    if (!navigator.canShare?.({ files: [file] })) {
      if (isIOS && installed()) return toast('This phone can’t share files from here. Update iOS, then try again.', { ms: 6000 });
      return download(file, name, done);
    }
    sharing = true;
    try { await navigator.share({ files: [file] }); done(); }
    catch (e) { if (!['AbortError', 'InvalidStateError'].includes(e.name)) toast('That didn’t work. Please try again.'); }
    sharing = false;
  },
  'pick-file': () => $('#file').click(),
  earlier: b => { const c = earlier[+b.dataset.i], state = c?.state(); if (state) putBack(state, `, kept on ${date(c.t)}`); else toast('That copy can’t be read.'); },
};
function download(file, name, done) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); done(); }

/* ---- adding to the Home Screen ---- */
let promptEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; });
const steps = () => `<ol class="steps"><li><span>Tap <b>Share</b> ${icon('share')} in Safari. If you can’t see it, tap the <b>•••</b> button first.</span></li><li><span>Scroll down and tap <b>Add to Home Screen</b> ${icon('plus')}</span></li><li><span>Leave <b>Open as Web App</b> on if it’s shown, then tap <b>Add</b>.</span></li><li><span>Open <b>LW Practice</b> from your Home Screen.</span></li></ol><p class="small muted gap-s">No Share button? You’re probably inside another app. Open this page in Safari first.</p>`;
export function install() {
  return {
    full: true, title: 'Add to Home Screen',
    top: topbar({ to: S.set.setup ? 'today' : 'welcome', title: 'Add to Home Screen' }),
    html: `<div class="pad"><header class="head"><h1>Add it to your Home Screen</h1><p>It then opens full screen and works without a signal, and your iPhone is less likely to clear your results. Do this before you start: results saved in Safari don’t move into the Home Screen app.</p></header>${isIOS || !promptEvent ? steps() : '<button class="btn" data-act="prompt">Install</button>'}</div>`,
  };
}
act.install = { prompt: async () => { await promptEvent.prompt(); promptEvent = null; go('today'); } };

/* ---- first run ---- */
export function welcome() {
  const first = isIOS && !installed();
  return {
    full: true, title: 'Welcome', cls: 'welcome',
    html: `<section class="hero pad"><div class="hero-in"><div><h1>LW Practice</h1><p>${bank.items.length} questions and scenarios for ACCA Corporate and Business Law, including four full mocks, and a running list of your weakest topics.</p></div>${sign(1)}</div></section>
<div class="pad">${first ? `<section class="block"><h2>First, add it to your Home Screen</h2><p class="muted">Results saved here in Safari don’t move into the Home Screen app, so do this before you start.</p>${steps()}<div class="mid-row"><button class="link" data-act="here">Use it in Safari anyway</button></div></section>` : ''}
<div id="setup" ${first ? 'hidden' : ''}><div class="field first"><label for="w-exam">When’s your exam?</label>${dateBox('w-exam', S.set.exam, M.dayKey())}</div>
<fieldset class="field"><legend>How many questions a day?</legend><p class="small muted" id="w-why"></p><div class="seg" role="radiogroup" aria-label="Questions a day">${goals.map(([n]) => `<button role="radio" data-act="goal" data-v="${n}" aria-checked="${S.set.goal === n}">${n}</button>`).join('')}</div></fieldset>
<fieldset class="field"><legend>What are you studying now?</legend><p class="small muted gap-b">If you’re just starting, leave it on the whole syllabus. You’ll begin at the beginning, two easy questions on each topic.</p>${focusChips()}</fieldset>
<button class="btn gap-t" data-act="begin">Get started</button><div class="mid-row"><button class="link" data-act="go" data-to="backup">Restore from a backup</button></div></div></div>`,
    mount: () => {
      $('#w-exam').addEventListener('change', () => { S.set.exam = $('#w-exam').value; if (M.outlook(S)) setGoal(M.GOALS.find(n => reaches(n)) || 60); why(); });
      $('#setup .chips').addEventListener('click', e => { const b = e.target.closest('[data-focus]'); if (b) tapFocus(b); });
      why();
      if (!S.rev) copies().then(([c]) => { if (c) $('#setup')?.insertAdjacentHTML('beforebegin', `<section class="block"><h2>Your results are still here</h2><p class="muted gap-b">The app kept a copy from ${longDay(c.t)}, with ${plural(c.n, 'answer')}.</p><button class="btn" data-act="go" data-to="backup">Bring them back</button></section>`); });
    },
  };
}
/** Would this daily goal get through every practice question before the exam? */
const reaches = n => { const was = S.set.goal; S.set.goal = n; const ok = !!M.outlook(S)?.ready; S.set.goal = was; return ok; };
function setGoal(n) { S.set.goal = n; $$('[data-act=goal]').forEach(b => b.setAttribute('aria-checked', +b.dataset.v === n)); }
/** What the chosen goal means, in time and in how far it gets. */
function why() {
  const g = S.set.goal, o = M.outlook(S), time = about(g * 1.5);
  $('#w-why').textContent = `${g} takes ${time} with explanations${!o ? '.' : o.ready ? ', and gets you through every practice question before your exam.' : `, and gets you through about ${o.reach} of the ${o.total} practice questions before your exam.`}`;
}
act.welcome = {
  here: b => { $('#setup').hidden = false; b.closest('section').remove(); window.scrollTo(0, 0); },
  goal: b => { setGoal(+b.dataset.v); why(); },
  begin: () => { S.set.exam = $('#w-exam').value; S.set.setup = true; save(); protect(); go('today', true); },
};
