import { beforeEach, expect, test, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
const confirmDialog = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('../src/ui.js', () => ({ confirmDialog, toast: vi.fn(), toastError: vi.fn() }));

import { saveNotes } from '../src/vault.js';

const files = [{ path: 'a.md', content: 'A' }, { path: 'b.md', content: 'B' }];
const writes = () => invoke.mock.calls.filter(([cmd]) => cmd === 'write_note').map(([, args]) => args);

beforeEach(() => {
  invoke.mockReset();
  confirmDialog.mockReset();
});

test('new notes are written without asking', async () => {
  invoke.mockImplementation(async cmd => (cmd === 'read_note' ? null : undefined));
  expect(await saveNotes(files)).toBe(true);
  expect(confirmDialog).not.toHaveBeenCalled();
  expect(writes()).toEqual([
    { path: 'a.md', content: 'A', overwrite: false },
    { path: 'b.md', content: 'B', overwrite: false },
  ]);
});

test('existing notes are named in the confirmation, and declining writes nothing', async () => {
  invoke.mockImplementation(async (cmd, { path }) => (cmd === 'read_note' && path === 'b.md' ? 'old' : null));
  confirmDialog.mockResolvedValue(false);
  expect(await saveNotes(files)).toBe(false);
  expect(confirmDialog).toHaveBeenCalledWith(expect.objectContaining({ items: ['b.md'], confirm: 'Replace note' }));
  expect(writes()).toEqual([]);
});

test('confirming replaces only the notes that exist', async () => {
  invoke.mockImplementation(async (cmd, { path }) => (cmd === 'read_note' ? (path === 'b.md' ? 'old' : null) : undefined));
  confirmDialog.mockResolvedValue(true);
  expect(await saveNotes(files)).toBe(true);
  expect(writes().map(w => [w.path, w.overwrite])).toEqual([['a.md', false], ['b.md', true]]);
});

test('the confirmation counts the notes when several would be replaced', async () => {
  invoke.mockImplementation(async cmd => (cmd === 'read_note' ? 'old' : undefined));
  confirmDialog.mockResolvedValue(false);
  await saveNotes(files);
  expect(confirmDialog).toHaveBeenCalledWith(expect.objectContaining({ confirm: 'Replace 2 notes' }));
});

test('a failed write says which notes were already saved', async () => {
  invoke.mockImplementation(async (cmd, args) => {
    if (cmd === 'read_note') return null;
    if (args.path === 'b.md') throw 'disk full';
  });
  await expect(saveNotes(files)).rejects.toThrow('disk full. Already saved: a.md.');
});

test('a failure on the first write has nothing to report as saved', async () => {
  invoke.mockImplementation(async cmd => {
    if (cmd === 'write_note') throw 'read-only vault';
    return null;
  });
  await expect(saveNotes(files)).rejects.toThrow(/^read-only vault\.$/);
});
