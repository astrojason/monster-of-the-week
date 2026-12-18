import type { Session } from "./types";

// The group plays on Pacific time; the named zone takes care of daylight saving.
const pacificDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

/** The Pacific-time day of `instant` if it is a Sunday, otherwise the Sunday before it, as YYYY-MM-DD. */
export function sundayOnOrBefore(instant: Date): string {
  const parts = pacificDate.formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value);
  // Calendar arithmetic in UTC, which has no clock changes.
  const d = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

export function firstSession(date: string): Omit<Session, "id"> {
  return {
    sessionNumber: 1,
    date,
    summary: "",
    transcript: "",
    transcriptName: "",
    playerNotes: "",
    createdAt: Date.now(),
  };
}

/** The next number after the highest one used, so a gap (a skipped session) never makes a duplicate. */
export function nextSessionNumber(sessions: { sessionNumber: number }[]): number {
  return sessions.reduce((max, s) => Math.max(max, s.sessionNumber), 0) + 1;
}

// A Firestore document holds 1 MiB in all; leave room for the summary, notes and field names.
export const MAX_TRANSCRIPT_BYTES = 900 * 1024;

/** Reads a transcript, refusing one the session document couldn't hold (Firestore would reject the write). */
export async function readTranscript(file: File): Promise<string> {
  if (file.size > MAX_TRANSCRIPT_BYTES) {
    throw new Error(
      `${file.name} is too large (${Math.round(file.size / 1024)} KB). Transcripts are stored in the session document and can be at most ${Math.round(MAX_TRANSCRIPT_BYTES / 1024)} KB; split it into several sessions or trim it.`
    );
  }
  return file.text();
}

/** The fields the edit dialog stores: the form, plus a replacement transcript when one was chosen. */
export async function sessionUpdates(
  form: Pick<Session, "sessionNumber" | "date" | "summary">,
  transcriptFile: File | null
): Promise<Record<string, unknown>> {
  const updates: Record<string, unknown> = {
    sessionNumber: Number(form.sessionNumber),
    date: form.date,
    summary: form.summary,
  };
  if (transcriptFile) {
    updates.transcript = await readTranscript(transcriptFile);
    updates.transcriptName = transcriptFile.name;
  }
  return updates;
}

/** The sessions just before and after `id` in session-number order. */
export function adjacentSessions<T extends { id: string; sessionNumber: number }>(
  sessions: T[],
  id: string
): { previous: T | null; next: T | null } {
  const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
  const i = sorted.findIndex((s) => s.id === id);
  if (i < 0) return { previous: null, next: null };
  return { previous: sorted[i - 1] ?? null, next: sorted[i + 1] ?? null };
}

/** A session's recap and transcript as one Markdown document, skipping whichever is empty. */
export function sessionMarkdown(
  mysteryTitle: string,
  s: Pick<Session, "sessionNumber" | "date" | "summary" | "transcript">
): string {
  const parts = [`# ${mysteryTitle}: Session ${s.sessionNumber} (${s.date})`];
  if (s.summary.trim()) parts.push(`## Recap\n\n${s.summary.trim()}`);
  if (s.transcript.trim()) parts.push(`## Transcript\n\n${s.transcript.trim()}`);
  return parts.join("\n\n") + "\n";
}

export function sessionFilename(mysteryTitle: string, s: Pick<Session, "sessionNumber">): string {
  const slug = mysteryTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mystery";
  return `${slug}-session-${s.sessionNumber}.md`;
}

/** Saves text as a file through the browser's download. */
export function downloadText(filename: string, text: string, type = "text/markdown"): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface TranscriptMatch {
  line: number;
  text: string;
}

/** Lines of a transcript containing `term` (ignoring case), with 1-based line numbers. */
export function searchTranscript(transcript: string, term: string): TranscriptMatch[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return [];
  return transcript
    .split("\n")
    .map((text, i) => ({ line: i + 1, text: text.trim() }))
    .filter((l) => l.text && l.text.toLowerCase().includes(needle));
}
