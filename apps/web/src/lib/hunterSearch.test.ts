import { describe, it, expect } from "vitest";
import { filterHunters, mineFirst, visibleHunters } from "./hunterSearch";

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

describe("visibleHunters", () => {
  const hs = [
    { name: "Bea", playbook: "Chosen", playedBy: "Sam" },
    { name: "Cal", playbook: "Monstrous", playedBy: "Al", archived: true },
  ];

  it("lists the active hunters, or the archived ones", () => {
    expect(visibleHunters(hs, false, "").map((h) => h.name)).toEqual(["Bea"]);
    expect(visibleHunters(hs, true, "").map((h) => h.name)).toEqual(["Cal"]);
  });

  it("narrows by the search text within that group", () => {
    expect(visibleHunters(hs, false, "cal")).toEqual([]);
    expect(visibleHunters(hs, true, "mons").map((h) => h.name)).toEqual(["Cal"]);
  });
});

describe("mineFirst", () => {
  const h = (name: string, playerEmails: string[]) => ({ name, playerEmails });

  it("puts the signed-in player's hunters first, keeping order otherwise", () => {
    const list = [h("A", ["x@e.com"]), h("B", ["Me@e.com"]), h("C", []), h("D", ["me@e.com"])];
    expect(mineFirst(list, "me@E.com").map((x) => x.name)).toEqual(["B", "D", "A", "C"]);
  });

  it("leaves the order alone with no email", () => {
    const list = [h("A", []), h("B", [])];
    expect(mineFirst(list, null)).toEqual(list);
  });
});
