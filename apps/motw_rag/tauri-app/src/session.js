import { postStream, withinBudget } from './api.js';
import { baseName, latestSession } from './pure.js';
import { showTokens } from './tokens.js';
import { $, busy, cover, errorBlock, esc, markdown } from './ui.js';
import { scanVault } from './vault.js';

let session = null;

export const sessionPanel = `
  <section class="panel" id="panel-session" hidden>
    <div class="toolbar">
      <h1 class="rough stacked"><small>previously</small> on…</h1>
      <button class="btn btn-red" id="prep-btn">Write next-session prep</button>
      <button class="btn btn-ghost" data-scan-threads>Find threads</button>
      <button class="btn btn-ghost" id="session-refresh">Refresh</button>
    </div>
    <div class="scroll">
      <div id="prep"></div>
      <div id="session-body"></div>
    </div>
  </section>`;

const noteBlock = (kind, note) => `
  <details class="record"><summary><span class="label">${esc(kind)}</span> ${esc(baseName(note.path))}</summary>
    <div class="prose">${markdown(note.content)}</div></details>`;

export async function showSession() {
  const done = cover($('panel-session'), 'Finding the last session…');
  try {
    session = latestSession(await scanVault());
    $('session-body').innerHTML = session
      ? noteBlock(session.kind, session.main)
        + (session.keeper ? noteBlock('Keeper tables', session.keeper) : '')
        + (session.kind === 'Transcript'
          ? '<p class="small">This session has no player recap yet, so scans read the transcript itself.</p>' : '')
      : `<p class="empty">No sessions yet. Add a transcript or player recap under
         <strong>03 Story/Sessions</strong>, named with its date, then Refresh.</p>`;
  } catch (err) {
    session = null;
    $('session-body').innerHTML = errorBlock('Could not read the last session', err);
  } finally {
    done();
  }
}

export function initSession() {
  $('session-refresh').addEventListener('click', showSession);
  $('prep-btn').addEventListener('click', () =>
    busy($('prep-btn'), 'Writing prep…', 'Prep not written', async () => {
      if (!session) throw new Error('No player recap or transcript found in 03 Story/Sessions.');
      const finished = await withinBudget(async override => {
        let text = '';
        await postStream('/session/next-steps', {
          source: session.main.content, keeper_notes: session.keeper?.content ?? '', override_limit: override,
        }, event => {
          if (event.token) {
            text += event.token;
            $('prep').innerHTML = `<div class="prose prep">${markdown(text)}</div>`;
          }
          if (event.tokens_total !== undefined) showTokens(event.tokens_total);
        });
        return true;
      });
      if (finished) $('prep').scrollIntoView({ block: 'nearest' });
    }));
}
