export type MarkdownFormat = "bold" | "italic" | "strike" | "code" | "link" | "list";

export interface Edit {
  value: string;
  start: number;
  end: number;
}

const WRAP: Record<"bold" | "italic" | "strike" | "code", [string, string]> = {
  bold: ["**", "**"],
  italic: ["*", "*"],
  strike: ["~~", "~~"],
  code: ["`", "`"],
};

/** Applies a formatting button to the selected text (`start`..`end`) and returns the new text and selection. */
export function applyFormat(value: string, start: number, end: number, format: MarkdownFormat): Edit {
  const selected = value.slice(start, end);

  if (format === "list") {
    // Prefix every line the selection touches.
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    const nl = value.indexOf("\n", end);
    const lineEnd = nl === -1 ? value.length : nl;
    const block = value.slice(lineStart, lineEnd);
    const allListed = block.split("\n").every((l) => l.startsWith("- "));
    const changed = block
      .split("\n")
      .map((l) => (allListed ? l.slice(2) : `- ${l}`))
      .join("\n");
    return { value: value.slice(0, lineStart) + changed + value.slice(lineEnd), start: lineStart, end: lineStart + changed.length };
  }

  if (format === "link") {
    const text = selected || "text";
    const inserted = `[${text}](https://)`;
    const urlStart = start + text.length + 3;
    return { value: value.slice(0, start) + inserted + value.slice(end), start: urlStart, end: urlStart + "https://".length };
  }

  const [open, close] = WRAP[format];
  // Pressing the button again on already-wrapped text unwraps it.
  if (selected.startsWith(open) && selected.endsWith(close) && selected.length >= open.length + close.length) {
    const inner = selected.slice(open.length, selected.length - close.length);
    return { value: value.slice(0, start) + inner + value.slice(end), start, end: start + inner.length };
  }
  const text = selected || "text";
  return {
    value: value.slice(0, start) + open + text + close + value.slice(end),
    start: start + open.length,
    end: start + open.length + text.length,
  };
}
