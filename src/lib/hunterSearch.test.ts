import { describe, it, expect } from "vitest";
import { filterHunters } from "./hunterSearch";

const hunters = [
  { name: "Alma", playbook: "Spooky", playedBy: "Steve" },
  { name: "Benny", playbook: "Gumshoe", playedBy: "Amy" },
];

describe("filterHunters", () => {
  it("returns everyone for a blank search", () => expect(filterHunters(hunters, "  ")).toHaveLength(2));
  it("matches name, playbook or player, ignoring case", () => {
    expect(filterHunters(hunters, "alma")).toEqual([hunters[0]]);
    expect(filterHunters(hunters, "GUMSHOE")).toEqual([hunters[1]]);
    expect(filterHunters(hunters, "amy")).toEqual([hunters[1]]);
  });
  it("needs every word to match", () => {
    expect(filterHunters(hunters, "alma steve")).toEqual([hunters[0]]);
    expect(filterHunters(hunters, "alma amy")).toEqual([]);
  });
});
