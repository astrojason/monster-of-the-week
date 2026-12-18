"use client";

import { Plus } from "lucide-react";

/** The Hunters title, the active/archived switch, and the keeper's New Hunter button. */
export function HunterListHeader({
  showArchived,
  archivedCount,
  isKeeper,
  onToggleArchived,
  onNew,
}: {
  showArchived: boolean;
  archivedCount: number;
  isKeeper: boolean;
  onToggleArchived: () => void;
  onNew: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold">{showArchived ? "Archived Hunters" : "Hunters"}</h1>
        {(archivedCount > 0 || showArchived) && (
          <button onClick={onToggleArchived} className="text-xs text-accent hover:text-accent-hover">
            {showArchived ? "Back to active" : `Show archived (${archivedCount})`}
          </button>
        )}
      </div>
      {isKeeper && (
        <button
          onClick={onNew}
          className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white text-sm px-4 py-2 rounded-md transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Hunter
        </button>
      )}
    </div>
  );
}
