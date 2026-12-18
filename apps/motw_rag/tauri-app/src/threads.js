import { post, withinBudget } from './api.js';
import { activeHunters, baseName, latestSession, threadHunters } from './pure.js';
import { refreshTokens } from './status.js';
import { $, busy, cover, errorBlock, esc, openDialog, toast, toastError } from './ui.js';
import { readThreadsFile, scanVault, writeThreadsFile } from './vault.js';

const STATUSES = ['active', 'dormant', 'resolved'];
const MARKS = { involved: ['✕', 'Involved'], stake: ['★', 'Personal stake'] };

let threads = [];
let hunters = [];
let openId = null;

export const threadsPanel = `
  <section class="panel" id="panel-threads" hidden>
    <div class="toolbar">
      <h1 class="rough stacked"><small>the</small> Loose <small>threads</small></h1>
      <button class="btn btn-red" data-scan-threads>Find threads in last session</button>
      <button class="btn btn-ghost" id="threads-refresh">Refresh</button>
    </div>
    <div class="scroll" id="threads-body"></div>
  </section>
  <dialog class="sheet" id="threads-dialog">
    <h2 class="rough">Threads to pull</h2>
    <div id="threads-proposed"></div>
    <div class="actions">
      <button class="btn btn-ghost" id="threads-cancel">Cancel</button>
      <button class="btn btn-red" id="threads-add">Add checked threads</button>
    </div>
  </dialog>`;

function render() {
  if (!threads.length) {
    $('threads-body').innerHTML = `<p class="empty">No plot threads yet. <strong>Find threads in last session</strong>
      reads your latest recap or transcript and lets you choose which ones to keep.</p>`;
    return;
  }
  const names = threadHunters(hunters, threads);
  $('threads-body').innerHTML = `
    <table class="striped matrix">
      <thead><tr><th>Thread</th>${names.map(n => `<th class="hunter">${esc(n)}</th>`).join('')}<th>Status</th></tr></thead>
      <tbody>${threads.map(t => `
        <tr class="status-${t.status}" data-id="${esc(t.id)}">
          <td><details ${t.id === openId ? 'open' : ''}><summary>${esc(t.title)}</summary><p>${esc(t.description)}</p></details></td>
          ${names.map(n => {
            const [mark, label] = MARKS[t.hunters.find(h => h.name === n)?.role] ?? ['', ''];
            return `<td class="mark" title="${label}">${mark}${label ? `<span class="sr">${label}</span>` : ''}</td>`;
          }).join('')}
          <td><select data-status aria-label="Status of ${esc(t.title)}">
            ${STATUSES.map(s => `<option value="${s}" ${s === t.status ? 'selected' : ''}>${s[0].toUpperCase()}${s.slice(1)}</option>`).join('')}
          </select></td>
        </tr>`).join('')}
      </tbody>
    </table>
    <p class="legend small"><b>✕</b> involved &nbsp; <b>★</b> personal stake</p>`;
}

export async function showThreads() {
  const done = cover($('panel-threads'), 'Reading plot threads…');
  try {
    const [content, notes] = await Promise.all([readThreadsFile(), scanVault()]);
    hunters = activeHunters(notes);
    threads = (await post('/threads/parse', { content })).threads;
    render();
  } catch (err) {
    $('threads-body').innerHTML = errorBlock('Could not load plot threads', err);
  } finally {
    done();
  }
}

async function changeStatus(select) {
  const row = select.closest('tr');
  const id = row.dataset.id;
  const done = cover(select.parentElement, 'Saving…');
  select.disabled = true;
  try {
    const res = await post('/threads/status', { content: await readThreadsFile(), id, status: select.value });
    await writeThreadsFile(res.markdown);
    threads = res.threads;
    toast(`Thread marked ${select.value}`);
  } catch (err) {
    toastError('Status not saved', err);
  } finally {
    done();
    openId = row.querySelector('details').open ? id : null;
    render();
  }
}

/** Shared by the Threads and Session pages. */
export const scanThreads = button => busy(button, 'Reading the vault…', 'Could not find threads', async step => {
  const session = latestSession(await scanVault());
  if (!session) throw new Error('No player recap or transcript found in 03 Story/Sessions.');
  step('Finding threads…');
  const res = await withinBudget(override => post('/threads/extract', {
    source: session.main.content, keeper_notes: session.keeper?.content ?? '', override_limit: override,
  }));
  refreshTokens();
  if (!res) return;
  if (!res.proposed.length) {
    toast(`No open threads in ${baseName(session.main.path)}`);
    return;
  }
  const dialog = $('threads-dialog');
  dialog.proposed = res.proposed;
  $('threads-proposed').innerHTML = `
    <p class="small">From the ${session.kind.toLowerCase()} <strong>${esc(baseName(session.main.path))}</strong>${
      session.keeper ? ' and its Keeper tables' : ''}. Uncheck any you don't want.</p>
    <ul class="checks striped">${res.proposed.map((t, i) => `
      <li><label class="check"><input type="checkbox" value="${i}" checked>
        <span><strong>${esc(t.title)}</strong><br>${esc(t.description)}
        ${t.hunters.length ? `<br><em>${t.hunters.map(h => `${esc(h.name)} (${h.role})`).join(', ')}</em>` : ''}</span></label></li>`).join('')}
    </ul>`;
  openDialog(dialog);
});

export function initThreads() {
  $('threads-refresh').addEventListener('click', showThreads);
  $('threads-body').addEventListener('change', e => {
    if (e.target.matches('[data-status]')) changeStatus(e.target);
  });
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-scan-threads]');
    if (btn) scanThreads(btn);
  });
  $('threads-cancel').addEventListener('click', () => $('threads-dialog').close());
  $('threads-add').addEventListener('click', () =>
    busy($('threads-add'), 'Saving…', 'Threads not saved', async () => {
      const dialog = $('threads-dialog');
      const chosen = [...dialog.querySelectorAll('input:checked')].map(c => dialog.proposed[c.value]);
      if (!chosen.length) throw new Error('No threads are checked.');
      const res = await post('/threads/add', { content: await readThreadsFile(), new: chosen });
      await writeThreadsFile(res.markdown);
      threads = res.threads;
      render();
      dialog.close();
      const skipped = chosen.length - res.added;
      toast(`${res.added} added to Plot Threads${skipped ? `, ${skipped} already there` : ''}`);
    }));
}
