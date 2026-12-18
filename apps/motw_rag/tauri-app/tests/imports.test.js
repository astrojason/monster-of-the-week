import { test } from 'vitest';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

function graph() {
  const edges = {};
  for (const file of readdirSync(SRC).filter(f => f.endsWith('.js'))) {
    const code = readFileSync(join(SRC, file), 'utf8');
    edges[file] = [...code.matchAll(/^import\s[^'"]*from\s+'\.\/([^']+\.js)'/gm)].map(m => m[1]);
  }
  return edges;
}

function findCycle(edges) {
  const state = {};
  const stack = [];
  const visit = node => {
    if (state[node] === 'done') return null;
    if (state[node] === 'active') return [...stack.slice(stack.indexOf(node)), node];
    state[node] = 'active';
    stack.push(node);
    for (const next of edges[node] ?? []) {
      const cycle = visit(next);
      if (cycle) return cycle;
    }
    stack.pop();
    state[node] = 'done';
    return null;
  };
  for (const node of Object.keys(edges)) {
    const cycle = visit(node);
    if (cycle) return cycle;
  }
  return null;
}

test('the UI modules do not import each other in a cycle', () => {
  const cycle = findCycle(graph());
  assert.equal(cycle, null, `import cycle: ${cycle?.join(' -> ')}`);
});
