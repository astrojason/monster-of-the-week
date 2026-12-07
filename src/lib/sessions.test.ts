import { describe, it, expect } from "vitest";
import { sundayOnOrBefore } from "./sessions";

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
