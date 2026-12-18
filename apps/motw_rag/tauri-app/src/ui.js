import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { stripFrontmatter } from './pure.js';

export const $ = id => document.getElementById(id);

export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export const markdown = text => DOMPurify.sanitize(marked.parse(stripFrontmatter(text)));

export const messageOf = err => (typeof err === 'string' ? err : err.message); // Tauri rejects with strings

// ── Toasts ──────────────────────────────────────────────────────────────
const toasts = document.createElement('div');
toasts.className = 'toasts';
toasts.setAttribute('role', 'status');
document.body.append(toasts);

const openDialogs = [];

// A modal makes everything outside it inert, so the toasts ride along inside the top one.
const rehomeToasts = () => (openDialogs.at(-1) ?? document.body).append(toasts);

export function openDialog(dialog) {
  if (dialog.open) return;
  dialog.showModal();
  openDialogs.push(dialog);
  rehomeToasts();
  dialog.addEventListener('close', () => {
    openDialogs.splice(openDialogs.indexOf(dialog), 1);
    rehomeToasts();
  }, { once: true });
}

/** Confirmations leave after 3 seconds. Errors stay until dismissed and can be copied. */
export function toast(message, kind = 'success') {
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.innerHTML = `<div class="toast-text"></div>
    ${kind === 'error' ? '<button class="toast-btn" data-copy>Copy</button>' : ''}
    <button class="toast-btn" data-close aria-label="Dismiss">✕</button>`;
  el.querySelector('.toast-text').textContent = message;
  el.querySelector('[data-close]').onclick = () => el.remove();
  const copy = el.querySelector('[data-copy]');
  if (copy) copy.onclick = () => copyText(message, copy);
  toasts.append(el);
  if (kind !== 'error') setTimeout(() => el.remove(), 3000);
}

export async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch (err) {
    button.textContent = `Copy failed: ${err.message}`;
  }
}

export const toastError = (what, err) => toast(`${what}: ${messageOf(err)}`, 'error');

/** An error shown in place of the content that failed to load. */
export function errorBlock(what, err) {
  return `<div class="error-block"><strong>${esc(what)}</strong><pre>${esc(messageOf(err))}</pre>
    <button class="btn btn-ghost" data-copy-error>Copy error</button></div>`;
}
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-copy-error]');
  if (btn) copyText(btn.parentElement.querySelector('pre').textContent, btn);
});

// ── Busy states ─────────────────────────────────────────────────────────
/** Disables the button and shows `label` with a spinner while work runs. Failures become a toast. */
export async function busy(button, label, what, work) {
  if (button.disabled) return;
  const before = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<span class="spinner"></span>${esc(label)}`;
  try {
    await work(step => { button.lastChild.textContent = step; });
  } catch (err) {
    toastError(what, err);
  } finally {
    button.disabled = false;
    button.innerHTML = before;
  }
}

/** Covers `el` with a spinner without moving anything. Returns the function that removes it. */
export function cover(el, label) {
  const overlay = document.createElement('div');
  overlay.className = 'cover';
  overlay.innerHTML = `<span class="spinner"></span><span>${esc(label)}</span>`;
  el.classList.add('covered');
  el.append(overlay);
  return () => {
    overlay.remove();
    el.classList.remove('covered');
  };
}

// ── Confirm dialog ──────────────────────────────────────────────────────
export function confirmDialog({ title, body, items = [], confirm }) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'sheet sheet-small';
    dialog.innerHTML = `<h2 class="rough">${esc(title)}</h2><p>${esc(body)}</p>
      ${items.length ? `<ul class="file-list">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
      <div class="actions"><button class="btn btn-ghost" data-no autofocus>Cancel</button>
      <button class="btn btn-red" data-yes>${esc(confirm)}</button></div>`;
    let answer = false;
    dialog.querySelector('[data-no]').onclick = () => dialog.close();
    dialog.querySelector('[data-yes]').onclick = () => { answer = true; dialog.close(); };
    document.body.append(dialog);
    openDialog(dialog);
    dialog.addEventListener('close', () => { dialog.remove(); resolve(answer); });
  });
}
