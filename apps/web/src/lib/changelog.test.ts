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

describe("readGitLog in the monorepo", () => {
  it("leaves out commits that only touch the other app", () => {
    const messages = readGitLog().map((e) => e.message);
    expect(messages).not.toContain("Keeper's Files 1.0.0: Monster of the Week campaign RAG");
  });

  it("keeps this app's history from before it moved to apps/web", () => {
    const messages = readGitLog().map((e) => e.message);
    expect(messages.some((m) => m.includes("MarkdownField"))).toBe(true);
  });
});
