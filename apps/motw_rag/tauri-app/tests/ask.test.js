import { beforeEach, expect, test, vi } from 'vitest';

const api = vi.hoisted(() => ({ postStream: vi.fn(), post: vi.fn(), withinBudget: vi.fn() }));
const showTokens = vi.hoisted(() => vi.fn());
const openNote = vi.hoisted(() => vi.fn());
const confirmDialog = vi.hoisted(() => vi.fn());
vi.mock('../src/api.js', () => api);
vi.mock('../src/tokens.js', () => ({ showTokens }));
vi.mock('../src/vault.js', () => ({ openNote }));
vi.mock('../src/ui.js', async importOriginal => ({ ...(await importOriginal()), confirmDialog }));

let ask;
const $ = id => document.getElementById(id);
const submit = text => {
  $('question').value = text;
  $('ask-form').dispatchEvent(new Event('submit', { cancelable: true }));
};
const settle = () => vi.waitFor(() => expect($('ask-btn').textContent).toBe('Ask'));
const key = (init) => $('question').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));

// ask.js keeps its state at module level, so each test gets a fresh copy.
beforeEach(async () => {
  vi.resetModules();
  Object.values(api).forEach(m => m.mockReset());
  [showTokens, openNote, confirmDialog].forEach(m => m.mockReset());
  api.withinBudget.mockImplementation(call => call(false));
  Element.prototype.scrollIntoView = vi.fn();
  document.body.innerHTML = '';
  ask = await import('../src/ask.js');
  document.body.insertAdjacentHTML('beforeend', ask.askPanel);
  ask.initAsk();
  ask.setReady(true);
});

const streams = (...events) => api.postStream.mockImplementation(async (_path, _body, onEvent) => events.forEach(onEvent));

test('shows the welcome until a question is asked, with Ask disabled until the index is open', () => {
  expect($('welcome')).not.toBeNull();
  expect($('clear-btn').hidden).toBe(true);
  ask.setReady(false);
  expect($('ask-btn').disabled).toBe(true);
});

test('streams the answer under the question and lists the sources it used', async () => {
  streams({ token: 'The well ' }, { token: 'is **cursed**.' }, {
    sources: [{ title: 'The Well', category: 'Mystery', rel_path: 'm/well.md', text: 'It **is** old.' }],
    tokens_total: 1200,
  });
  submit('  What is in the well?  ');
  await settle();
  expect(document.querySelector('.question').textContent).toBe('What is in the well?');
  expect(document.querySelector('.answer strong').textContent).toBe('cursed');
  expect(document.querySelector('.sources summary').textContent).toBe('1 excerpts consulted');
  expect(showTokens).toHaveBeenCalledWith(1200);
  expect(api.postStream).toHaveBeenCalledWith('/query', { question: 'What is in the well?', override_limit: false }, expect.any(Function));
  expect($('welcome')).toBeNull();
  expect($('question').value).toBe('');
  expect($('clear-btn').hidden).toBe(false);
  expect($('ask-btn').disabled).toBe(false);
});

test('shows Asking… and blocks a second question while one is running', async () => {
  let finish;
  api.postStream.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  submit('first');
  expect($('ask-btn').textContent).toBe('Asking…');
  expect($('ask-btn').disabled).toBe(true);
  submit('second');
  expect(api.postStream).toHaveBeenCalledTimes(1);
  finish();
  await settle();
});

test('ignores empty questions and questions asked before the index is open', () => {
  submit('   ');
  ask.setReady(false);
  submit('real question');
  expect(api.postStream).not.toHaveBeenCalled();
});

test('a failure keeps what had arrived and shows the full message under it', async () => {
  api.postStream.mockImplementation(async (_p, _b, onEvent) => {
    onEvent({ token: 'Partial answer' });
    throw new Error('The server closed the connection before finishing.');
  });
  submit('q');
  await settle();
  expect(document.querySelector('.answer').textContent).toContain('Partial answer');
  expect(document.querySelector('.error-block').textContent).toContain('That question failed');
  expect(document.querySelector('.error-block pre').textContent).toBe('The server closed the connection before finishing.');
  expect($('ask-btn').disabled).toBe(false);
});

test('a failure before any answer replaces the searching message', async () => {
  api.postStream.mockRejectedValue(new Error('offline'));
  submit('q');
  await settle();
  expect(document.querySelector('.answer .spinner')).toBeNull();
  expect(document.querySelector('.error-block pre').textContent).toBe('offline');
});

test('declining to go over the daily limit says the question was not asked', async () => {
  api.withinBudget.mockResolvedValue(null);
  submit('q');
  await settle();
  expect(document.querySelector('.answer').textContent).toBe('Not asked: the daily limit is reached.');
});

test('Enter asks, but Shift+Enter and composing do not', async () => {
  streams();
  $('question').value = 'via enter';
  key({ key: 'Enter', shiftKey: true });
  key({ key: 'Enter', isComposing: true });
  expect(api.postStream).not.toHaveBeenCalled();
  key({ key: 'Enter' });
  await settle();
  expect(api.postStream).toHaveBeenCalledTimes(1);
});

test('clicking a suggested question asks it, and clicking a source opens its note', async () => {
  api.post.mockResolvedValue({ questions: ['Who is Bea?'] });
  await ask.loadSuggestions();
  streams({ sources: [{ title: 'T', category: 'C', rel_path: 'notes/t.md', text: 'x' }] });
  document.querySelector('[data-question]').click();
  await settle();
  expect(api.postStream).toHaveBeenCalledWith('/query', expect.objectContaining({ question: 'Who is Bea?' }), expect.any(Function));
  document.querySelector('[data-open]').click();
  expect(openNote).toHaveBeenCalledWith('notes/t.md');
});

test('suggestions that fail to load show the full error with a copy button', async () => {
  api.post.mockRejectedValue(new Error('daily limit reached'));
  await ask.loadSuggestions();
  expect($('suggestions').textContent).toContain('daily limit reached');
  expect($('suggestions').querySelector('[data-copy-error]')).not.toBeNull();
});

test('clearing asks first, counting what will be lost, and only a yes clears it', async () => {
  streams();
  submit('one');
  await settle();
  submit('two');
  await settle();
  confirmDialog.mockResolvedValueOnce(false);
  $('clear-btn').click();
  await vi.waitFor(() => expect(confirmDialog).toHaveBeenCalledTimes(1));
  expect(confirmDialog.mock.calls[0][0].body).toContain('2 questions and their answers');
  expect(document.querySelectorAll('.entry')).toHaveLength(2);

  confirmDialog.mockResolvedValueOnce(true);
  $('clear-btn').click();
  await vi.waitFor(() => expect($('welcome')).not.toBeNull());
  expect(document.querySelectorAll('.entry')).toHaveLength(0);
});
