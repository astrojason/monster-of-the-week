// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readGitLog } from "./changelog";

describe("readGitLog", () => {
  it("returns real commits from this repository", () => {
    const [first] = readGitLog();
    expect(first.hash).toMatch(/^[0-9a-f]{7,}$/);
    expect(first.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(first.message).not.toBe("");
  });
});
