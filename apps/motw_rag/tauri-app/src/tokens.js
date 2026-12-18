import { get } from './api.js';
import { $, messageOf } from './ui.js';

const LIMIT = 250_000;
export const BOXES = 10;

/** The day's budget as a harm track: one box per 25,000 tokens. */
export function showTokens(used) {
  const filled = Math.min(BOXES, Math.ceil((used / LIMIT) * BOXES));
  [...$('harm').children].forEach((box, i) => box.classList.toggle('marked', i < filled));
  const label = `${used.toLocaleString()} of ${LIMIT.toLocaleString()}`;
  $('harm').setAttribute('aria-label', `${label} tokens used today`);
  $('token-label').textContent = used >= LIMIT ? `${label}. Limit reached.` : label;
}

export async function refreshTokens() {
  try {
    showTokens((await get('/tokens')).used);
  } catch (err) {
    $('token-label').textContent = messageOf(err);
  }
}
