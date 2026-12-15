import { describe, it, expect } from "vitest";
import { MAX_TRANSCRIPT_BYTES, adjacentSessions, nextSessionNumber, readTranscript, sundayOnOrBefore } from "./sessions";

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
