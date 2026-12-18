import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const refreshTokens = vi.hoisted(() => vi.fn());
const loadSuggestions = vi.hoisted(() => vi.fn());
const setReady = vi.hoisted(() => vi.fn());
vi.mock('../src/api.js', () => ({ API: 'http://server', ...api }));
vi.mock('../src/tokens.js', () => ({ refreshTokens, BOXES: 10 }));
vi.mock('../src/ask.js', () => ({ loadSuggestions, setReady }));

const text = id => document.getElementById(id).textContent;
const open = (extra = {}) => ({ loaded: true, loading: false, chunks: 1234, ...extra });
const offlineError = Object.assign(new Error("Can't reach the server"), { code: 'offline' });
const tick = ms => vi.advanceTimersByTimeAsync(ms);

let initStatus;

// status.js and ui.js keep state at module level, so each test gets fresh copies.
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  document.body.innerHTML = '';
  const status = await import('../src/status.js');
  initStatus = status.initStatus;
  document.body.insertAdjacentHTML('beforeend', `${status.sidebar}<div id="blocker"></div>`);
  Object.values(api).forEach(m => m.mockReset());
  [refreshTokens, loadSuggestions, setReady].forEach(m => m.mockReset());
  loadSuggestions.mockResolvedValue();
});
afterEach(() => vi.useRealTimers());

test('shows the index as open once the server reports it loaded, and unblocks the page', async () => {
  api.get.mockResolvedValue(open());
  initStatus();
  await tick(0);
  expect(text('index-state')).toBe('Open');
  expect(text('index-detail')).toContain('1,234 excerpts');
  expect(document.getElementById('blocker').hidden).toBe(true);
  expect(setReady).toHaveBeenLastCalledWith(true);
});

test('tokens and suggestions load once, however often the status is polled', async () => {
  api.get.mockResolvedValue(open());
  initStatus();
  await tick(0);
  await tick(10_000);
  await tick(10_000);
  expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(3);
  expect(loadSuggestions).toHaveBeenCalledTimes(1);
  expect(refreshTokens).toHaveBeenCalledTimes(2); // once on first contact, once after the suggestions
});

test('polls quickly while the index loads, then slows down', async () => {
  api.get.mockResolvedValue({ loaded: false, loading: true, loading_elapsed: 3 });
  initStatus();
  await tick(0);
  expect(text('index-state')).toBe('Loading…');
  expect(document.getElementById('blocker').textContent).toContain('Opening the case files');
  const quick = api.get.mock.calls.length;
  await tick(2000);
  expect(api.get.mock.calls.length).toBe(quick + 1);
});

test('an unreachable server blocks the page with how to start it, and keeps checking', async () => {
  api.get.mockRejectedValue(offlineError);
  initStatus();
  await tick(0);
  expect(text('index-state')).toBe('Server offline');
  expect(document.getElementById('blocker').textContent).toContain("Nobody's answering");
  expect(document.getElementById('blocker').hidden).toBe(false);
  const before = api.get.mock.calls.length;
  await tick(2000);
  expect(api.get.mock.calls.length).toBe(before + 1);
});

test('another failure shows its full message instead of the generic offline detail', async () => {
  api.get.mockRejectedValue(new Error('HTTP 500 from /status: boom'));
  initStatus();
  await tick(0);
  expect(text('index-detail')).toBe('HTTP 500 from /status: boom');
});

test('the tokens refresh again when the server comes back', async () => {
  api.get.mockRejectedValueOnce(offlineError).mockResolvedValue(open({ loaded: false, loading: true, loading_elapsed: 0 }));
  initStatus();
  await tick(0);
  expect(refreshTokens).not.toHaveBeenCalled();
  await tick(2000);
  expect(refreshTokens).toHaveBeenCalledTimes(1);
});

test('reloading waits for the index, then confirms with the excerpt count', async () => {
  api.get.mockResolvedValue(open());
  api.post.mockResolvedValue({});
  initStatus();
  await tick(0);
  api.get.mockResolvedValueOnce({ loading: true }).mockResolvedValue(open({ chunks: 99 }));
  document.getElementById('reload-btn').click();
  await tick(1500);
  expect(api.post).toHaveBeenCalledWith('/reload');
  expect(document.body.textContent).toContain('Index reloaded: 99 excerpts');
});

test('a reload that ends in an index error is reported in full', async () => {
  api.get.mockResolvedValue(open());
  api.post.mockResolvedValue({});
  initStatus();
  await tick(0);
  api.get.mockResolvedValue({ loading: false, loaded: false, error: { message: 'vault missing' } });
  document.getElementById('reload-btn').click();
  await tick(1500);
  expect(document.body.textContent).toContain('vault missing');
});
