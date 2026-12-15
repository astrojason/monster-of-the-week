import { describe, it, expect } from "vitest";
import { applyFormat } from "./markdownFormat";

describe("applyFormat", () => {
  it("wraps the selection and keeps it selected", () => {
    expect(applyFormat("a big cat", 2, 5, "bold")).toEqual({ value: "a **big** cat", start: 4, end: 7 });
  });
  it("inserts placeholder text when nothing is selected", () => {
    expect(applyFormat("", 0, 0, "italic")).toEqual({ value: "*text*", start: 1, end: 5 });
  });
  it("unwraps text that is already wrapped", () => {
    expect(applyFormat("a **big** cat", 2, 9, "bold")).toEqual({ value: "a big cat", start: 2, end: 5 });
  });
  it("supports strikethrough and code", () => {
    expect(applyFormat("x", 0, 1, "strike").value).toBe("~~x~~");
    expect(applyFormat("x", 0, 1, "code").value).toBe("`x`");
  });
  it("makes a link and selects the address", () => {
    const e = applyFormat("see map", 4, 7, "link");
    expect(e.value).toBe("see [map](https://)");
    expect(e.value.slice(e.start, e.end)).toBe("https://");
  });
  it("turns every touched line into a list item, and back", () => {
    const listed = applyFormat("one\ntwo\nthree", 0, 7, "list");
    expect(listed.value).toBe("- one\n- two\nthree");
    expect(applyFormat(listed.value, listed.start, listed.end, "list").value).toBe("one\ntwo\nthree");
  });
});
