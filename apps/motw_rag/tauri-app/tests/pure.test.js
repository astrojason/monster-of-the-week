import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activeHunters, latestSession, noteHealth, obsidianUrl, offlineHelp, sseParser, threadHunters,
} from '../src/pure.js';

const S = '03 Story/Sessions';
const note = (path, content = 'A note with enough words in it to count as finished.') => ({ path, content });

test('note health', () => {
  assert.equal(noteHealth('---\na: 1\n---\n# Title\n[[Link]]\n'), 'blank');
  assert.equal(noteHealth('# Title\nshort'), 'stub');
  assert.equal(noteHealth(note('x').content), 'ok');
});

test('obsidian links are encoded and drop the extension', () => {
  assert.equal(obsidianUrl('03 Story/a&b.md'),
    'obsidian://open?vault=Monster%20of%20the%20Week&file=03%20Story%2Fa%26b');
});

test('latest session falls back to the transcript until a recap exists', () => {
  const t = note(`${S}/Transcripts/2026-12-06.md`);
  assert.equal(latestSession([]), null);
  assert.equal(latestSession([t]).kind, 'Transcript');
  const r = note(`${S}/Recap - Player/2026/2026-12-06 Recap.md`);
  assert.equal(latestSession([t, r]).main, r);
  const newer = note(`${S}/Transcripts/2026-12-13.md`);
  assert.equal(latestSession([t, r, newer]).main, newer);
});

test('keeper tables are only used for the same session', () => {
  const r = note(`${S}/Recap - Player/2026-12-13.md`);
  const k = d => note(`${S}/Recap - Keeper - Element Tables/${d}.md`);
  assert.equal(latestSession([r, k('2026-12-06')]).keeper, null);
  assert.equal(latestSession([r, k('2026-12-13')]).keeper.path, k('2026-12-13').path);
});

test('hunters skip the dead and merge with names in threads', () => {
  const H = '02 Characters/Hunters';
  const hunters = activeHunters([note(`${H}/Alma.md`), note(`${H}/Old.md`, '#deceased')]);
  assert.deepEqual(threadHunters(hunters, [{ hunters: [{ name: 'Earl' }, { name: 'Alma' }] }]), ['Alma', 'Earl']);
});

test('sse events split across chunks', () => {
  const feed = sseParser();
  assert.deepEqual(feed('data: {"token":"a'), []);
  assert.deepEqual(feed('b"}\n\ndata: {"done":true}\n\n'), [{ token: 'ab' }, { done: true }]);
});

test('offline help only suggests starting a server when it should be on this machine', () => {
  assert.match(offlineHelp('http://localhost:8766'), /uv run server\.py/);
  assert.match(offlineHelp('http://astroserver:8766'), /home network/);
});
