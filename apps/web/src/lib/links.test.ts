import { describe, it, expect } from "vitest";
import { cleanLinks } from "./links";

describe("cleanLinks", () => {
  it("trims, drops blank rows and adds https to a bare address", () => {
    expect(cleanLinks([{ name: " Sheet ", url: "example.com/a " }, { name: "", url: "" }])).toEqual([
      { name: "Sheet", url: "https://example.com/a" },
    ]);
  });

  it("rejects a half-filled row", () => {
    expect(() => cleanLinks([{ name: "Sheet", url: "" }])).toThrow(/both a name and a target/);
  });

  it("rejects anything that is not a web address", () => {
    expect(() => cleanLinks([{ name: "Bad", url: "javascript:alert(1)" }])).toThrow(/web address/);
  });
});
