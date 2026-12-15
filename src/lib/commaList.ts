/** Splits "a, b (c, d)" into ["a", "b (c, d)"]: commas inside closed parentheses don't separate items. */
export function splitCommaList(text: string): string[] {
  const items: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") {
      i = closingParen(text, i) ?? i;
    } else if (text[i] === ",") {
      items.push(text.slice(start, i));
      start = i + 1;
    }
  }
  items.push(text.slice(start));
  return items.map((s) => s.trim()).filter(Boolean);
}

function closingParen(text: string, open: number): number | null {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return i;
  }
  return null;
}
