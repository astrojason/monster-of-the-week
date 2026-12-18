import type { Hunter } from "./types";

/** Hunters whose name, playbook or player contains every word typed, ignoring case. */
export function filterHunters<T extends Pick<Hunter, "name" | "playbook" | "playedBy">>(hunters: T[], text: string): T[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return hunters;
  return hunters.filter((h) => {
    const haystack = `${h.name} ${h.playbook} ${h.playedBy}`.toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}
