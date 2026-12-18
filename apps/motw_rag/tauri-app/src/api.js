import { confirmDialog, toast } from './ui.js';
import { sseParser } from './pure.js';

export const API = import.meta.env?.VITE_API_URL || 'http://localhost:8766';

class ApiError extends Error {
  constructor({ code = 'error', message, ...details }) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

async function request(path, options) {
  let res;
  try {
    res = await fetch(`${API}${path}`, options);
  } catch (err) {
    throw new ApiError({ code: 'offline', message: `Can't reach the server at ${API} (${err.message})` });
  }
  if (res.ok) return res;
  const body = await res.text();
  let error;
  try {
    error = JSON.parse(body).error;
  } catch {
    error = undefined; // not our JSON: the raw body below is the message
  }
  throw new ApiError(error ?? { message: `HTTP ${res.status} from ${path}: ${body}` });
}

export const get = async path => (await request(path)).json();

const send = (path, body) => request(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export async function post(path, body = {}) {
  const data = await (await send(path, body)).json();
  data.warnings?.forEach(w => toast(w, 'error'));
  return data;
}

/** Acts on one stream event: throws for an error, shows a warning, and says whether the stream is complete. */
function handleStreamEvent(event, onEvent) {
  if (event.error) throw new ApiError(event.error);
  if (event.warning) toast(event.warning, 'error');
  if (event.done) return true;
  onEvent(event);
  return false;
}

/** Posts and calls onEvent for each event. Throws if the stream reports an error or is cut off. */
export async function postStream(path, body, onEvent) {
  const reader = (await send(path, body)).body.getReader();
  const decoder = new TextDecoder();
  const feed = sseParser();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw new ApiError({ message: 'The server closed the connection before finishing.' });
    for (const event of feed(decoder.decode(value, { stream: true }))) {
      if (handleStreamEvent(event, onEvent)) return;
    }
  }
}

/** Runs call(false); at the daily limit, asks, then runs call(true). Returns null if declined. */
export async function withinBudget(call) {
  try {
    return await call(false);
  } catch (err) {
    if (err.code !== 'limit_exceeded') throw err;
    const go = await confirmDialog({
      title: 'Daily limit reached',
      body: `${err.details.used.toLocaleString()} of ${err.details.limit.toLocaleString()} tokens are used today. Going over may cost money on your OpenAI account.`,
      confirm: 'Go over the limit',
    });
    return go ? call(true) : null;
  }
}
