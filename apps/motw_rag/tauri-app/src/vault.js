import { invoke } from '@tauri-apps/api/core';
import { THREADS_PATH, obsidianUrl } from './pure.js';
import { confirmDialog, toast, toastError } from './ui.js';

/** Every note in the vault, read fresh so the app never works from a stale copy. */
export async function scanVault() {
  const { notes, errors } = await invoke('scan_vault');
  if (errors.length) toast(`Some notes could not be read:\n${errors.join('\n')}`, 'error');
  return notes;
}

export const readThreadsFile = async () => (await invoke('read_note', { path: THREADS_PATH })) ?? '';

export const writeThreadsFile = content =>
  invoke('write_note', { path: THREADS_PATH, content, overwrite: true });

export async function openNote(path) {
  try {
    await invoke('open_in_obsidian', { url: obsidianUrl(path) });
    toast('Opened in Obsidian');
  } catch (err) {
    toastError('Could not open the note', err);
  }
}

async function existingPaths(files) {
  const existing = [];
  for (const f of files) {
    if ((await invoke('read_note', { path: f.path })) !== null) existing.push(f.path);
  }
  return existing;
}

const confirmReplace = existing => confirmDialog({
  title: 'Replace these notes?',
  body: 'They are already in your vault. Saving replaces everything in them, and this cannot be undone here.',
  items: existing,
  confirm: existing.length === 1 ? 'Replace note' : `Replace ${existing.length} notes`,
});

async function writeAll(files, existing) {
  const saved = [];
  for (const f of files) {
    try {
      await invoke('write_note', { path: f.path, content: f.content, overwrite: existing.includes(f.path) });
      saved.push(f.path);
    } catch (err) {
      const done = saved.length ? ` Already saved: ${saved.join(', ')}.` : '';
      throw new Error(`${err}.${done}`);
    }
  }
}

/** Writes new notes, asking first if any would replace one that exists. False if cancelled. */
export async function saveNotes(files) {
  const existing = await existingPaths(files);
  if (existing.length && !(await confirmReplace(existing))) return false;
  await writeAll(files, existing);
  return true;
}
