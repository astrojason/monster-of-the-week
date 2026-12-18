import { postStream, post, withinBudget } from './api.js';
import { $, confirmDialog, errorBlock, esc, markdown, messageOf } from './ui.js';
import { showTokens } from './tokens.js';
import { openNote } from './vault.js';

let asking = false;
let ready = false;
let suggestions = `<p class="muted"><span class="spinner"></span>Reading your notes for good questions…</p>`;

export const askPanel = `
  <section class="panel" id="panel-ask">
    <div class="scroll" id="messages"></div>
    <form class="ask-bar" id="ask-form">
      <textarea id="question" rows="1" placeholder="Ask about a hunter, a monster, a clue…" aria-label="Your question"></textarea>
      <button class="btn btn-red" id="ask-btn" disabled>Ask</button>
      <button class="btn btn-ghost" id="clear-btn" type="button" hidden>Clear</button>
    </form>
  </section>`;

function showWelcome() {
  $('messages').innerHTML = `
    <div class="welcome" id="welcome">
      <h1 class="rough stacked"><small>What do we</small> know <small>so far?</small></h1>
      <p class="lede">Somebody at the table always remembers it differently. Ask, and you'll get only
      what's written in your campaign notes, with the pages it came from.</p>
      <h3>Pick a question, or write your own</h3>
      <div id="suggestions">${suggestions}</div>
    </div>`;
  $('clear-btn').hidden = true;
}

export async function loadSuggestions() {
  try {
    // At the daily limit this shows the error instead of asking: the Keeper didn't request it.
    const { questions } = await post('/suggest');
    suggestions = `<ul class="checks">${questions.map(q =>
      `<li><button class="check" data-question="${esc(q)}">${esc(q)}</button></li>`).join('')}</ul>`;
  } catch (err) {
    suggestions = errorBlock('Could not suggest questions', err);
  }
  if ($('suggestions')) $('suggestions').innerHTML = suggestions;
}

export function setReady(isReady) {
  ready = isReady;
  if (!asking) $('ask-btn').disabled = !ready;
}

const sourcesHtml = sources => `
  <details class="sources"><summary>${sources.length} excerpts consulted</summary>
    <ol class="striped">${sources.map(s => `
      <li><button class="source" data-open="${esc(s.rel_path)}" title="Open in Obsidian">
        <strong>${esc(s.title)}</strong> <span class="muted">${esc(s.category)}</span>
        <span class="excerpt">${esc(s.text.replaceAll('**', ''))}</span></button></li>`).join('')}
    </ol></details>`;

async function ask(typed) {
  const question = typed.trim();
  if (asking || !ready || !question) return;
  asking = true;
  const button = $('ask-btn');
  button.disabled = true;
  button.innerHTML = '<span class="spinner"></span>Asking…';
  $('question').value = '';
  $('question').style.height = '';
  $('welcome')?.remove();
  $('clear-btn').hidden = false;
  $('clear-btn').disabled = true;

  const entry = document.createElement('article');
  entry.className = 'entry';
  entry.innerHTML = `<h2 class="question">${esc(question)}</h2>
    <div class="answer"><p class="muted"><span class="spinner"></span>Searching the case files…</p></div>`;
  $('messages').append(entry);
  entry.scrollIntoView({ block: 'start' });
  const answer = entry.querySelector('.answer');

  try {
    const result = await withinBudget(async override => {
      let text = '';
      await postStream('/query', { question, override_limit: override }, event => {
        if (event.token) {
          text += event.token;
          answer.innerHTML = markdown(text);
        }
        if (event.sources) entry.insertAdjacentHTML('beforeend', sourcesHtml(event.sources));
        if (event.tokens_total !== undefined) showTokens(event.tokens_total);
      });
      return true;
    });
    if (!result) answer.innerHTML = '<p class="muted">Not asked: the daily limit is reached.</p>';
  } catch (err) {
    // Keep whatever had already arrived, with the failure under it.
    if (answer.querySelector('.spinner')) answer.innerHTML = '';
    answer.insertAdjacentHTML('beforeend', errorBlock('That question failed', messageOf(err)));
  } finally {
    asking = false;
    button.innerHTML = 'Ask';
    button.disabled = !ready;
    $('clear-btn').disabled = false;
    $('question').focus();
  }
}

export function initAsk() {
  showWelcome();
  const input = $('question');
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ask(input.value);
    }
  });
  $('ask-form').addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  $('messages').addEventListener('click', e => {
    const q = e.target.closest('[data-question]');
    if (q) ask(q.dataset.question);
    const source = e.target.closest('[data-open]');
    if (source) openNote(source.dataset.open);
  });
  $('clear-btn').addEventListener('click', async () => {
    const count = document.querySelectorAll('.entry').length;
    const yes = await confirmDialog({
      title: 'Clear this conversation?',
      body: `${count} ${count === 1 ? 'question and its answer' : 'questions and their answers'} will be lost. Your notes are not touched.`,
      confirm: 'Clear conversation',
    });
    if (yes) showWelcome();
  });
}
