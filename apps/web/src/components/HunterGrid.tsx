"use client";

import type { Hunter } from "@/lib/types";
import type { PlaybookOptionOverrides } from "@/lib/playbookOptionsStore";
import { HunterCard } from "./HunterCard";

/** What to say when no hunters are shown, and why. */
export function emptyHuntersMessage({ loadError, search, showArchived }: { loadError: boolean; search: string; showArchived: boolean }) {
  if (loadError) return "Could not load hunters.";
  if (search.trim()) return `No hunters match "${search.trim()}".`;
  return showArchived ? "No archived hunters." : "No active hunters.";
}

export function HunterGrid({
  hunters,
  optionOverrides,
  onUpdate,
  emptyMessage,
  emptyHint,
}: {
  hunters: Hunter[];
  optionOverrides: PlaybookOptionOverrides;
  onUpdate: (hunter: Hunter) => void;
  emptyMessage: string;
  emptyHint?: string;
}) {
  if (hunters.length === 0) {
    return (
      <div className="text-center py-20 text-muted">
        <p>{emptyMessage}</p>
        {emptyHint && <p className="text-sm mt-1">{emptyHint}</p>}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {hunters.map((hunter) => (
        <HunterCard key={hunter.id} hunter={hunter} optionOverrides={optionOverrides} onUpdate={onUpdate} />
      ))}
    </div>
  );
}
