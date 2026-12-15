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
    keeperNotes: "",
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
