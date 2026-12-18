import { describe, expect, it } from "vitest";
import { splitCommaList } from "./commaList";

describe("splitCommaList", () => {
  it("splits on commas, trimming and dropping blanks", () => {
    expect(splitCommaList(" Laptop, Liquor flask ,, 9mm ")).toEqual(["Laptop", "Liquor flask", "9mm"]);
  });

  it("keeps commas inside parentheses, nested ones too", () => {
    expect(splitCommaList("Occult Confidential, The Naked City (contacts: bartenders, criminals (street), morgue), Asphalt Jungle"))
      .toEqual(["Occult Confidential", "The Naked City (contacts: bartenders, criminals (street), morgue)", "Asphalt Jungle"]);
  });

  it("still splits when a parenthesis is never closed", () => {
    expect(splitCommaList("Axe (rusty, Rope")).toEqual(["Axe (rusty", "Rope"]);
  });
});
