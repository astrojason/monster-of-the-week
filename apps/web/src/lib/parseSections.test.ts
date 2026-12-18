import { describe, it, expect } from "vitest";
import { parseSections } from "./parseSections";
import { PLAYBOOK_OPTION_DEFAULTS } from "./playbookOptionsData";

describe("parseSections", () => {
  it("accepts every built-in playbook", () => {
    for (const sections of Object.values(PLAYBOOK_OPTION_DEFAULTS)) {
      expect(parseSections(JSON.stringify(sections))).toEqual(sections);
    }
  });
});
