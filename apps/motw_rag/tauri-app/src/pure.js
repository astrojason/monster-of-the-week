// Logic with no DOM, network or Tauri, so `npm test` can run it in Node.

const VAULT_NAME = 'Monster of the Week';
export const THREADS_PATH = '03 Story/Plot Threads.md';
const SESSIONS = '03 Story/Sessions';

export const baseName = path => path.split('/').pop().replace(/\.md$/, '');
export const folderOf = path => path.split('/').slice(0, -1).join(' / ');
export const stripFrontmatter = text => text.replace(/^---\s*\n[\s\S]*?\n---\s*(\n|$)/, '');

export function obsidianUrl(path) {
  const file = encodeURIComponent(path.replace(/\.md$/, ''));
  return `obsidian://open?vault=${encodeURIComponent(VAULT_NAME)}&file=${file}`;
}

/** 'blank' has only headings, links or properties; 'stub' has under 40 characters of text. */
export function noteHealth(content) {
  const text = stripFrontmatter(content)
    .replace(/^\s*#{1,6}\s+.*/gm, '')
    .replace(/^\s*\[\[.+?\]\]\s*$/gm, '')
    .trim();
  if (!text) return 'blank';
  return text.length < 40 ? 'stub' : 'ok';
}

const notesIn = (notes, folder) => notes.filter(n => n.path.startsWith(`${folder}/`));
const sessionDate = note => baseName(note.path).match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? '';

function newest(notes, folder) {
  return notesIn(notes, folder)
    .filter(n => noteHealth(n.content) !== 'blank')
    .sort((a, b) => sessionDate(b).localeCompare(sessionDate(a)) || b.path.localeCompare(a.path))[0];
}

/**
 * What the Session and Threads scans read: the latest player recap, or the transcript when that
 * session has no recap yet. Keeper tables are included only when they are from the same session.
 */
export function latestSession(notes) {
  const recap = newest(notes, `${SESSIONS}/Recap - Player`);
  const transcript = newest(notes, `${SESSIONS}/Transcripts`);
  const useTranscript = transcript && (!recap || sessionDate(transcript) > sessionDate(recap));
  const main = useTranscript ? transcript : recap;
  if (!main) return null;
  const tables = newest(notes, `${SESSIONS}/Recap - Keeper - Element Tables`);
  return {
    main,
    kind: useTranscript ? 'Transcript' : 'Player recap',
    keeper: tables && sessionDate(tables) === sessionDate(main) ? tables : null,
  };
}

export function activeHunters(notes) {
  return notesIn(notes, '02 Characters/Hunters')
    .filter(n => !/#(inactive|deceased|retired)\b/.test(n.content))
    .map(n => ({ name: baseName(n.path), content: stripFrontmatter(n.content).trim() }));
}

export const huntersBrief = hunters =>
  hunters.map(h => `${h.name}: ${h.content.slice(0, 500)}`).join('\n\n');

export function settings(notes) {
  return notesIn(notes, '01 World/Locations').map(n => ({ name: baseName(n.path), content: n.content }));
}

/** Matrix columns: hunters with notes first, then any only named in threads. */
export function threadHunters(hunters, threads) {
  return [...new Set([...hunters.map(h => h.name), ...threads.flatMap(t => t.hunters.map(h => h.name))])];
}

export function offlineHelp(api) {
  return /\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${api}/`)
    ? `The server at ${api} is not running. Start it from the motw_rag folder:\n\nuv run server.py`
    : `The server at ${api} can't be reached. Check that this Mac is on the home network and that the motw-rag container is running there.`;
}

/** Feed it text as it arrives; it returns the complete SSE payloads so far. */
export function sseParser() {
  let buffer = '';
  return chunk => {
    buffer += chunk;
    const events = buffer.split('\n\n');
    buffer = events.pop();
    return events.filter(e => e.startsWith('data: ')).map(e => JSON.parse(e.slice(6)));
  };
}

/** What the sidebar says about the index: a headline, whether to spin, and a detail line. */
export function indexState(s, api) {
  if (s.offline) return { text: 'Server offline', spinner: false, detail: `No answer from ${api}` };
  if (s.loading) return { text: 'Loading…', spinner: true, detail: `${s.loading_elapsed}s` };
  if (s.error) return { text: 'Index error', spinner: false, detail: s.error.message };
  const when = s.last_ingest && new Date(s.last_ingest).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  return { text: 'Open', spinner: false, detail: `${s.chunks.toLocaleString()} excerpts${when ? `, indexed ${when}` : ''}` };
}
