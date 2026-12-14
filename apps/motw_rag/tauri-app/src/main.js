import '@fontsource/league-gothic';
import '@fontsource-variable/crimson-pro';
import '@fontsource-variable/crimson-pro/wght-italic.css';
import torn from './torn.svg?raw';
import { get } from './api.js';
import { askPanel, initAsk } from './ask.js';
import { initVault, showVault, vaultPanel } from './curator.js';
import { generateDialogs, initGenerate } from './generate.js';
import { initSession, sessionPanel, showSession } from './session.js';
import { initStatus, sidebar } from './status.js';
import { initThreads, showThreads, threadsPanel } from './threads.js';
import { $, cover, errorBlock, esc } from './ui.js';

const PAGES = {
  ask: ['Ask', () => {}],
  threads: ['Threads', showThreads],
  session: ['Session', showSession],
  vault: ['Vault', showVault],
  changelog: ['Changelog', showChangelog],
};

const eyes = [[8, 30, 1], [23, 12, .7], [37, 38, 1.25], [56, 16, .8], [72, 34, 1.05], [88, 14, .65]];

$('app').innerHTML = `
  <header class="masthead">
    <div class="brand">
      <div class="title rough"><small>the</small> Keeper's <small>files</small></div>
      <button class="version" data-page="changelog" title="See what changed">v${__APP_VERSION__}</button>
    </div>
    <div class="eyes" aria-hidden="true">${'<span><i></i><i></i></span>'.repeat(eyes.length)}</div>
    <nav>${Object.entries(PAGES).filter(([k]) => k !== 'changelog').map(([key, [label]]) =>
      `<button data-page="${key}">${label}</button>`).join('')}</nav>
    ${torn}
  </header>
  <div class="spread">
    <main>
      <div class="page">
        ${askPanel}${threadsPanel}${sessionPanel}${vaultPanel}
        <section class="panel" id="panel-changelog" hidden>
          <div class="toolbar"><h1 class="rough">Changelog</h1><span>v${__APP_VERSION__}</span></div>
          <div class="scroll" id="changelog-body"></div>
        </section>
      </div>
      <div class="running-head" id="running-head" aria-hidden="true"></div>
    </main>
    ${sidebar}
  </div>
  ${generateDialogs}`;

// Set from script: the packaged app's CSP blocks inline style attributes.
document.querySelectorAll('.eyes span').forEach((pair, i) => {
  const [x, y, scale] = eyes[i];
  pair.style.left = `${x}%`;
  pair.style.top = `${y}px`;
  pair.style.setProperty('--s', scale);
  pair.style.setProperty('--d', `${i * 1.7}s`);
});

$('panel-ask').insertAdjacentHTML('beforeend', '<div class="blocker" id="blocker"></div>');

async function showChangelog() {
  const done = cover($('panel-changelog'), 'Reading the log…');
  try {
    const { entries } = await get('/changelog');
    $('changelog-body').innerHTML = `<ul class="striped changelog">${entries.map(e =>
      `<li><time>${esc(e.date)}</time><code>${esc(e.hash)}</code><span>${esc(e.message)}</span></li>`).join('')}</ul>`;
  } catch (err) {
    $('changelog-body').innerHTML = errorBlock('Could not load the changelog', err);
  } finally {
    done();
  }
}

function go(page) {
  const [label, show] = PAGES[page];
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== `panel-${page}`; });
  document.querySelectorAll('[data-page]').forEach(b => {
    if (b.dataset.page === page) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('running-head').textContent = `The Keeper's Files • ${label}`;
  show();
}
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-page]');
  if (btn) go(btn.dataset.page);
});

initAsk();
initThreads();
initSession();
initVault();
initGenerate();
initStatus();
go('ask');
