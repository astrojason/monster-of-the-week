import assert from 'node:assert/strict';
import test from 'node:test';

// ui.js builds its toast container when it loads, so give it just enough of a document.
const element = () => ({ setAttribute() {}, append() {}, addEventListener() {}, classList: { add() {}, remove() {} } });
globalThis.document = { createElement: element, body: element(), addEventListener() {}, getElementById: element };

const { get, postStream } = await import('../src/api.js');

const sse = (...events) => events.map(e => `data: ${JSON.stringify(e)}\n\n`);
const streamOf = chunks => new ReadableStream({
  start(controller) {
    chunks.forEach(c => controller.enqueue(new TextEncoder().encode(c)));
    controller.close();
  },
});
const respond = (body, init = {}) => async () => ({ ok: true, body: streamOf(body), ...init });

test('streamed events arrive in order, even when split across chunks, and done ends the stream', async () => {
  const [a, b, c] = sse({ token: 'Hel' }, { token: 'lo' }, { done: true });
  globalThis.fetch = respond([a, b.slice(0, 5), b.slice(5) + c]);
  const seen = [];
  await postStream('/query', {}, e => seen.push(e));
  assert.deepEqual(seen, [{ token: 'Hel' }, { token: 'lo' }]);
});

test('an error event throws with its code and details', async () => {
  globalThis.fetch = respond(sse({ token: 'x' }, { error: { code: 'limit_exceeded', message: 'Over', used: 5, limit: 4 } }));
  await assert.rejects(postStream('/query', {}, () => {}), err => {
    assert.equal(err.code, 'limit_exceeded');
    assert.equal(err.message, 'Over');
    assert.deepEqual(err.details, { used: 5, limit: 4 });
    return true;
  });
});

test('a stream that ends without done is reported, not treated as finished', async () => {
  globalThis.fetch = respond(sse({ token: 'x' }));
  await assert.rejects(postStream('/query', {}, () => {}), /closed the connection before finishing/);
});

test('an unreachable server is an offline error naming the cause', async () => {
  globalThis.fetch = async () => { throw new Error('connection refused'); };
  await assert.rejects(get('/status'), err => err.code === 'offline' && /connection refused/.test(err.message));
});

test('an HTTP error carries the server error body when it is ours', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 500, text: async () => JSON.stringify({ error: { code: 'index_failed', message: 'No index' } }) });
  await assert.rejects(get('/status'), err => err.code === 'index_failed' && err.message === 'No index');
});

test('an HTTP error with some other body shows the status, path and raw body', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 502, text: async () => '<html>Bad gateway</html>' });
  await assert.rejects(get('/status'), /HTTP 502 from \/status: <html>Bad gateway<\/html>/);
});
