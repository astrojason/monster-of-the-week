import { describe, it, expect } from "vitest";
import { Editor } from "@tiptap/core";
import { markdownExtensions } from "./markdownEditorExtensions";

const roundTrip = (md: string) => {
  const editor = new Editor({ extensions: markdownExtensions(), content: md, contentType: "markdown" });
  const out = editor.getMarkdown();
  editor.destroy();
  return out;
};

describe("live editor round trip", () => {
  it("keeps typical notes exactly as written", () => {
    for (const md of [
      "**bold** *it* ~~x~~ `c` [l](https://a.b)",
      "- one\n- two\n\n1. a\n2. b",
      "# T\n\n> quote\n\n---",
      "para one\n\npara two",
    ]) {
      expect(roundTrip(md)).toBe(md);
    }
  });

  it("keeps single line breaks, which the display renders as line breaks", () => {
    // Saved as a trailing-space break; remark-breaks and CommonMark both render it as a <br>.
    expect(roundTrip("first\nsecond")).toBe("first  \nsecond");
  });

  it("keeps tables", () => {
    expect(roundTrip("| a | b |\n| - | - |\n| 1 | 2 |").trim()).toBe("| a   | b   |\n| --- | --- |\n| 1   | 2   |");
  });
});
