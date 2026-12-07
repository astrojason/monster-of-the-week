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
