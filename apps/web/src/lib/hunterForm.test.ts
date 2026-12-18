import { describe, expect, it } from "vitest";
import { hunterListFields } from "./hunterForm";

describe("hunterListFields", () => {
  it("clamps stats to -3..3 and splits lists on commas outside parentheses", () => {
    const out = hunterListFields({
      charm: 9, cool: -9, sharp: 1, tough: 0, weird: 2,
      moves: "A, B (x, y)", gear: "", options: "Z",
    });
    expect(out.stats).toEqual({ charm: 3, cool: -3, sharp: 1, tough: 0, weird: 2 });
    expect(out.moves).toEqual(["A", "B (x, y)"]);
    expect(out.options).toEqual(["Z"]);
  });
});
