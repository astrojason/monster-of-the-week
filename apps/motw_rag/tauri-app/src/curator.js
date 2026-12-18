import { baseName, folderOf, noteHealth } from './pure.js';
import { $, cover, errorBlock, esc, toast } from './ui.js';
import { openNote, scanVault } from './vault.js';

let notes = [];
let filter = 'all';

export const vaultPanel = `
  <section class="panel" id="panel-vault" hidden>
    <div class="toolbar">
      <h1 class="rough stacked"><small>the</small> Vault</h1>
      <button class="btn btn-red" id="vault-pick">Pick one to finish</button>
      <button class="btn btn-ghost" id="vault-refresh">Rescan</button>
    </div>
    <div class="filters">
      <div id="vault-filters"></div>
      <input type="search" id="vault-search" placeholder="Search by name" aria-label="Search notes by name">
    </div>
    <div class="scroll"><ul class="striped notes" id="vault-list"></ul></div>
  </section>`;

function render() {
  const count = h => notes.filter(n => h === 'all' || n.health === h).length;
  $('vault-filters').innerHTML = [['all', 'All'], ['blank', 'Blank'], ['stub', 'Stub']].map(([key, label]) =>
    `<button class="filter" data-filter="${key}" aria-pressed="${key === filter}">${label} ${count(key)}</button>`).join('');
  const q = $('vault-search').value.trim().toLowerCase();
  const shown = notes.filter(n =>
    (filter === 'all' || n.health === filter) && baseName(n.path).toLowerCase().includes(q));
  $('vault-list').innerHTML = shown.map(n => `
    <li><button class="note" data-path="${esc(n.path)}" title="Open in Obsidian">
      <strong>${esc(baseName(n.path))}</strong>${n.health === 'ok' ? '' : `<span class="tag">${n.health}</span>`}
      <span class="muted">${esc(folderOf(n.path))}</span></button></li>`).join('')
    || `<li class="empty">${notes.length ? 'No notes match.' : 'This vault has no notes yet.'}</li>`;
}

export async function showVault() {
  const done = cover($('panel-vault'), 'Scanning the vault…');
  try {
    notes = (await scanVault()).map(n => ({ path: n.path, health: noteHealth(n.content) }));
    render();
  } catch (err) {
    $('vault-list').innerHTML = `<li>${errorBlock('Could not scan the vault', err)}</li>`;
  } finally {
    done();
  }
}

export function initVault() {
  $('vault-refresh').addEventListener('click', showVault);
  $('vault-search').addEventListener('input', render);
  $('vault-filters').addEventListener('click', e => {
    const btn = e.target.closest('[data-filter]');
    if (btn) { filter = btn.dataset.filter; render(); }
  });
  $('vault-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-path]');
    if (btn) openNote(btn.dataset.path);
  });
  $('vault-pick').addEventListener('click', () => {
    const unfinished = notes.filter(n => n.health !== 'ok');
    if (!unfinished.length) { toast('Every note has something in it'); return; }
    openNote(unfinished[Math.floor(Math.random() * unfinished.length)].path);
  });
}
