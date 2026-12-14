import { API, get, post } from './api.js';
import { $, busy, esc, messageOf, toast } from './ui.js';
import { loadSuggestions, setReady } from './ask.js';

const LIMIT = 250_000;
const BOXES = 10;

export const sidebar = `
  <aside class="sidebar">
    <section>
      <h2 class="rough">The files</h2>
      <p class="index-state" id="index-state"><span class="spinner"></span>Connecting…</p>
      <p class="small" id="index-detail"></p>
      <button class="btn btn-line" id="reload-btn">Reload index</button>
    </section>
    <section>
      <h2 class="rough">Tokens today</h2>
      <div class="harm" id="harm" role="img" aria-label="Token usage not loaded">${'<i></i>'.repeat(BOXES)}</div>
      <p class="small" id="token-label"><span class="spinner"></span>Checking…</p>
    </section>
    <section>
      <h2 class="rough">Make trouble</h2>
      <button class="btn btn-red" id="open-mystery">New mystery</button>
      <button class="btn btn-line" id="open-bystanders">New bystanders</button>
    </section>
  </aside>`;

/** The day's budget as a harm track: one box per 25,000 tokens. */
export function showTokens(used) {
  const filled = Math.min(BOXES, Math.ceil((used / LIMIT) * BOXES));
  [...$('harm').children].forEach((box, i) => box.classList.toggle('marked', i < filled));
  const label = `${used.toLocaleString()} of ${LIMIT.toLocaleString()}`;
  $('harm').setAttribute('aria-label', `${label} tokens used today`);
  $('token-label').textContent = used >= LIMIT ? `${label}. Limit reached.` : label;
}

export async function refreshTokens() {
  try {
    showTokens((await get('/tokens')).used);
  } catch (err) {
    $('token-label').textContent = messageOf(err);
  }
}

let wasLoaded = false;
let wasReachable = false;

function render(s) {
  const state = $('index-state');
  const detail = $('index-detail');
  const blocker = $('blocker');
  setReady(s.loaded);
  $('reload-btn').disabled = s.loading || s.offline;

  if (s.offline) {
    state.textContent = 'Server offline';
    detail.textContent = `No answer from ${API}`;
  } else if (s.loading) {
    state.innerHTML = '<span class="spinner"></span>Loading…';
    detail.textContent = `${s.loading_elapsed}s`;
  } else if (s.error) {
    state.textContent = 'Index error';
    detail.textContent = s.error.message;
  } else {
    state.textContent = 'Open';
    const when = s.last_ingest && new Date(s.last_ingest).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    detail.textContent = `${s.chunks.toLocaleString()} excerpts${when ? `, indexed ${when}` : ''}`;
  }

  // Only asking needs the index, so only that page is blocked.
  blocker.hidden = s.loaded;
  if (!s.loaded) {
    blocker.innerHTML = s.loading || s.starting
      ? '<div><span class="spinner spinner-big"></span><p>Opening the case files…</p></div>'
      : `<div><h2 class="rough">${s.offline ? "Nobody's answering" : "The files won't open"}</h2>
          <pre>${esc(s.offline ? `The server at ${API} is not running. Start it from the motw_rag folder:\n\nuv run server.py` : s.error.message)}</pre>
          <p>This page checks again every few seconds.</p></div>`;
  }
}

async function poll() {
  let delay = 2000;
  try {
    const s = await get('/status');
    render(s);
    if (!wasReachable) refreshTokens();
    wasReachable = true;
    if (s.loaded && !wasLoaded) {
      wasLoaded = true;
      loadSuggestions().then(refreshTokens);
    }
    if (s.loaded && !s.loading) delay = 10000;
  } catch (err) {
    wasReachable = false;
    render({ offline: true, loaded: false });
    if (err.code !== 'offline') $('index-detail').textContent = messageOf(err);
  }
  setTimeout(poll, delay);
}

export function initStatus() {
  render({ loaded: false, starting: true, loading: true, loading_elapsed: 0 });
  poll();
  $('reload-btn').addEventListener('click', () =>
    busy($('reload-btn'), 'Reloading…', 'Reload failed', async () => {
      await post('/reload');
      let s;
      do {
        await new Promise(r => setTimeout(r, 500));
        s = await get('/status');
      } while (s.loading);
      render(s);
      if (s.error) throw new Error(s.error.message);
      toast(`Index reloaded: ${s.chunks.toLocaleString()} excerpts`);
    }));
}
