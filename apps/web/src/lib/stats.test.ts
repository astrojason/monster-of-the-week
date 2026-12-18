import { describe, it, expect } from "vitest";
import { clampStat } from "./stats";

describe("clampStat", () => {
  it("keeps in-range ratings", () => expect([-3, 0, 2, 3].map(clampStat)).toEqual([-3, 0, 2, 3]));
  it("clamps out-of-range ratings", () => expect([9, -7].map(clampStat)).toEqual([3, -3]));
  it("turns junk into 0", () => expect(clampStat(NaN)).toBe(0));
});
