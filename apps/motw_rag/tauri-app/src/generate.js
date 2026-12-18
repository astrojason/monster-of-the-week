import { post, withinBudget } from './api.js';
import { activeHunters, huntersBrief, settings } from './pure.js';
import { refreshTokens } from './tokens.js';
import { $, busy, esc, openDialog, toast, toastError } from './ui.js';
import { saveNotes, scanVault } from './vault.js';

let places = [];
const results = new Map(); // card id -> what its Save button sends

const settingField = `<label>Where does it happen?
  <input name="setting" list="places" placeholder="A town, a building, or one of your locations" autocomplete="off"></label>`;

export const generateDialogs = `
  <datalist id="places"></datalist>
  <dialog class="sheet sheet-wide" id="mystery-dialog">
    <header><h2 class="rough">New mystery</h2><button class="close" aria-label="Close">✕</button></header>
    <form>${settingField}
      <label>Any idea to build on?
        <input name="idea" placeholder="Optional: something in the stained glass" autocomplete="off"></label>
      <button class="btn btn-red">Write the mystery</button>
    </form>
    <div class="results"></div>
  </dialog>
  <dialog class="sheet sheet-wide" id="bystanders-dialog">
    <header><h2 class="rough">New bystanders</h2><button class="close" aria-label="Close">✕</button></header>
    <form>${settingField}
      <label class="count">How many?<input name="count" type="number" min="1" max="20" value="5" required></label>
      <button class="btn btn-red">Round them up</button>
    </form>
    <div class="results"></div>
  </dialog>`;

const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;

const bystanderBody = b => `
  <p class="type">${esc(b.type)} <em>(${esc(b.motivation)})</em></p>
  <p>${esc(b.occupation)}, ${esc(b.pronouns)}. ${esc(b.look)}</p>
  ${list(b.habits.map(esc))}
  <p><b>Knows:</b> ${esc(b.knows)}</p>`;

const bystanderTitle = b => `<h3>${esc(b.name)} <span class="say">${esc(b.pronunciation)}</span></h3>`;

function mysteryBody(m) {
  const mon = m.monster;
  return `
    <p>${esc(m.concept)}</p><p><b>Hook:</b> ${esc(m.hook)}</p>
    <div class="monster">
      <h3>${esc(mon.name)}</h3><p class="type">${esc(mon.type)} <em>(${esc(mon.motivation)})</em></p>
      <p>${esc(mon.description)}</p>
      <div class="columns">
        <div><h4>Powers</h4>${list(mon.powers.map(esc))}</div>
        <div><h4>Attacks</h4>${list(mon.attacks.map(a => `${esc(a.name)}: ${a.harm}-harm ${esc(a.tags)}`))}</div>
      </div>
      <p><b>Armour:</b> ${mon.armour}</p>
      <p class="harm-line"><b>Harm:</b> <span class="harm harm-ink" role="img" aria-label="${mon.harm_capacity} harm capacity">${'<i></i>'.repeat(Math.max(0, Math.min(mon.harm_capacity, 30)))}</span></p>
      <p><b>Weakness:</b> ${esc(mon.weakness)}</p>
    </div>
    <h4>Countdown</h4>
    <ol class="countdown striped">${Object.entries(m.countdown).map(([step, text]) =>
      `<li><b>${esc(step)}</b><span>${esc(text)}</span></li>`).join('')}</ol>
    <h4>Locations</h4>${list(m.locations.map(l => `<b>${esc(l.name)}</b> <em>(${esc(l.type)})</em> ${esc(l.description)}`))}
    <h4>Bystanders</h4>
    ${m.bystanders.map(b => `<details class="record"><summary>${esc(b.name)} <span class="muted">${esc(b.type)}</span></summary>${bystanderBody(b)}</details>`).join('')}`;
}

function card(title, body, save) {
  const id = crypto.randomUUID();
  results.set(id, save);
  return `<article class="card" data-card="${id}"><header>${title}
    <button class="btn btn-ghost" data-save>Save to vault</button></header>${body}</article>`;
}

async function saveCard(button) {
  const { path, body } = results.get(button.closest('[data-card]').dataset.card);
  let saved = false;
  await busy(button, 'Saving…', 'Not saved', async () => {
    const { files } = await post(path, body);
    saved = await saveNotes(files);
    if (saved) toast(files.length === 1 ? `Saved ${files[0].path}` : `Saved ${files.length} notes: the mystery and its bystanders`);
  });
  if (saved) button.textContent = 'Saved. Save again';
}

async function openGenerator(dialog) {
  openDialog(dialog);
  try {
    places = settings(await scanVault());
    $('places').innerHTML = places.map(p => `<option value="${esc(p.name)}">`).join('');
  } catch (err) {
    toastError('Could not list your locations', err);
  }
}

function wire(dialog, what, request, cards) {
  const form = dialog.querySelector('form');
  const out = dialog.querySelector('.results');
  const button = form.querySelector('button');
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  form.addEventListener('submit', e => {
    e.preventDefault();
    busy(button, 'Reading your notes…', what, async step => {
      const fields = Object.fromEntries(new FormData(form));
      const setting = fields.setting.trim();
      const notes = await scanVault();
      const seed = {
        setting,
        setting_notes: settings(notes).find(p => p.name === setting)?.content ?? '',
        hunters: huntersBrief(activeHunters(notes)),
      };
      step('Writing…');
      const res = await withinBudget(override => request({ ...seed, override_limit: override }, fields));
      refreshTokens();
      // Earlier results stay below the new ones, so nothing unsaved is lost.
      if (res) out.insertAdjacentHTML('afterbegin', cards(res, setting));
    });
  });
}

export function initGenerate() {
  $('open-mystery').addEventListener('click', () => openGenerator($('mystery-dialog')));
  $('open-bystanders').addEventListener('click', () => openGenerator($('bystanders-dialog')));
  wire($('mystery-dialog'), 'Mystery not written',
    (seed, f) => post('/generate/mystery', { ...seed, idea: f.idea.trim() }),
    ({ mystery }, setting) => card(`<h3 class="rough card-title">${esc(mystery.title)}</h3>`, mysteryBody(mystery),
      { path: '/notes/mystery', body: { mystery, setting } }));
  wire($('bystanders-dialog'), 'Bystanders not written',
    (seed, f) => post('/generate/bystanders', { ...seed, count: Number(f.count) }),
    ({ bystanders }, setting) => bystanders.map(b => card(bystanderTitle(b), bystanderBody(b),
      { path: '/notes/bystander', body: { bystander: b, setting } })).join(''));
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-save]');
    if (btn) saveCard(btn);
  });
}
