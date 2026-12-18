import { describe, it, expect } from "vitest";
import { rollMove } from "./dice";

const sequence = (...values: number[]) => () => values.shift()!;

describe("rollMove", () => {
  it("rolls two six-sided dice and adds the modifier", () => {
    expect(rollMove(2, sequence(0, 0.999))).toEqual({ dice: [1, 6], modifier: 2, total: 9, outcome: "mixed" });
  });

  it("classifies 10+ as a success and 6 or less as a miss", () => {
    expect(rollMove(0, sequence(0.7, 0.7)).outcome).toBe("success");
    expect(rollMove(-1, sequence(0.4, 0.5)).outcome).toBe("miss");
  });
});
