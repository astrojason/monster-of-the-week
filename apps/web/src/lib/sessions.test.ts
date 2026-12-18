import { describe, it, expect } from "vitest";
import { MAX_TRANSCRIPT_BYTES, searchTranscript, sessionFilename, sessionMarkdown, adjacentSessions, nextSessionNumber, readTranscript, sessionUpdates, sundayOnOrBefore } from "./sessions";

const at = (utc: string) => sundayOnOrBefore(new Date(utc));

describe("sundayOnOrBefore (Pacific time)", () => {
  it("keeps a Sunday evening even though it is already Monday in UTC", () => {
    expect(at("2026-12-07T07:30:00Z")).toBe("2026-12-06"); // Sun 11:30pm PST
  });
  it("goes back to the previous Sunday", () => {
    expect(at("2026-12-07T08:30:00Z")).toBe("2026-12-06"); // Mon 12:30am PST
    expect(at("2026-12-12T20:00:00Z")).toBe("2026-12-06"); // Saturday
  });
  it("follows daylight saving time", () => {
    // 07:30 UTC Sunday is Sunday 12:30am in summer (PDT), but still Saturday in winter (PST).
    expect(at("2026-07-12T07:30:00Z")).toBe("2026-07-12");
    expect(at("2026-12-13T07:30:00Z")).toBe("2026-12-06");
  });
  it("handles the days the clocks change", () => {
    expect(at("2027-03-14T12:00:00Z")).toBe("2027-03-14");
    expect(at("2026-11-01T12:00:00Z")).toBe("2026-11-01");
  });
  it("crosses a year boundary", () => {
    expect(at("2027-01-01T20:00:00Z")).toBe("2026-12-27");
  });
});

describe("nextSessionNumber", () => {
  it("starts at 1", () => expect(nextSessionNumber([])).toBe(1));
  it("follows the highest number, not the count, so gaps never cause a duplicate", () => {
    expect(nextSessionNumber([{ sessionNumber: 1 }, { sessionNumber: 3 }])).toBe(4);
  });
});

describe("readTranscript", () => {
  it("returns the file's text", async () => {
    expect(await readTranscript(new File(["# hi"], "a.md"))).toBe("# hi");
  });
  it("rejects a file too large for one Firestore document, naming the limit", async () => {
    const big = new File([new Uint8Array(MAX_TRANSCRIPT_BYTES + 1)], "big.md");
    await expect(readTranscript(big)).rejects.toThrow(/big\.md.*too large/i);
  });
});

describe("adjacentSessions", () => {
  const list = [
    { id: "c", sessionNumber: 3 },
    { id: "a", sessionNumber: 1 },
    { id: "b", sessionNumber: 2 },
  ];
  it("finds the sessions either side, whatever order they arrive in", () => {
    const { previous, next } = adjacentSessions(list, "b");
    expect(previous?.id).toBe("a");
    expect(next?.id).toBe("c");
  });
  it("has no previous for the first or no next for the last", () => {
    expect(adjacentSessions(list, "a").previous).toBeNull();
    expect(adjacentSessions(list, "c").next).toBeNull();
  });
  it("has neither when the session isn't in the list", () => {
    expect(adjacentSessions(list, "x")).toEqual({ previous: null, next: null });
  });
});

describe("session export", () => {
  const session = { sessionNumber: 2, date: "2026-12-06", summary: "They found the well.", transcript: "GM: hello" };
  it("combines the recap and transcript under headings", () => {
    const md = sessionMarkdown("The Well", session);
    expect(md).toContain("# The Well: Session 2 (2026-12-06)");
    expect(md).toContain("## Recap\n\nThey found the well.");
    expect(md).toContain("## Transcript\n\nGM: hello");
  });
  it("leaves out sections that are empty", () => {
    const md = sessionMarkdown("The Well", { ...session, transcript: "" });
    expect(md).not.toContain("Transcript");
  });
  it("builds a safe filename", () => {
    expect(sessionFilename("The Well / Part 1?", session)).toBe("the-well-part-1-session-2.md");
  });
});

describe("searchTranscript", () => {
  const text = "GM: The well is dry.\n\nAmy: I check the WELL.\nSteve: Nope.";
  it("finds matching lines case-insensitively, with their line numbers", () => {
    expect(searchTranscript(text, "well")).toEqual([
      { line: 1, text: "GM: The well is dry." },
      { line: 3, text: "Amy: I check the WELL." },
    ]);
  });
  it("finds nothing for a blank or missing term", () => {
    expect(searchTranscript(text, "  ")).toEqual([]);
    expect(searchTranscript(text, "zombie")).toEqual([]);
  });
});

describe("sessionUpdates", () => {
  const form = { sessionNumber: "3" as unknown as number, date: "2026-12-13", summary: "Recap" };

  it("turns the form into the fields to store, with the number as a number", async () => {
    expect(await sessionUpdates(form, null)).toEqual({ sessionNumber: 3, date: "2026-12-13", summary: "Recap" });
  });

  it("adds the transcript and its file name when one was chosen", async () => {
    expect(await sessionUpdates(form, new File(["# hi"], "a.md"))).toEqual({
      sessionNumber: 3,
      date: "2026-12-13",
      summary: "Recap",
      transcript: "# hi",
      transcriptName: "a.md",
    });
  });

  it("refuses a transcript that is too large", async () => {
    const big = new File([new Uint8Array(MAX_TRANSCRIPT_BYTES + 1)], "big.md");
    await expect(sessionUpdates(form, big)).rejects.toThrow(/big\.md.*too large/i);
  });
});
