"use client";

import { Loader2, Save } from "lucide-react";
import type { Hunter } from "@/lib/types";
import { MarkdownField } from "./MarkdownField";
import { Markdown } from "./Markdown";
import { StatIcon } from "./StatIcon";

const STATS = ["charm", "cool", "sharp", "tough", "weird"] as const;

export type StatName = (typeof STATS)[number];

/** A labelled row of small chips (moves, gear, other options). Renders nothing when empty. */
export function ChipList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mb-3">
      <p className="text-xs text-muted uppercase tracking-wide mb-1">{label}</p>
      <div className="flex flex-wrap gap-1">
        {items.map((item, i) => (
          <span key={i} className="text-xs bg-background border border-border px-2 py-0.5 rounded">
            <Markdown inline text={item} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** The five stats; each is a roll button when the viewer may roll for this hunter. */
export function StatsGrid({
  stats,
  canRoll,
  onRoll,
}: {
  stats: Hunter["stats"];
  canRoll: boolean;
  onRoll: (stat: StatName) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-1 my-3">
      {STATS.map((stat) => {
        const content = (
          <>
            <div className="flex justify-center text-muted"><StatIcon stat={stat} /></div>
            <div className={`text-sm font-bold ${stats[stat] >= 0 ? "text-foreground" : "text-danger"}`}>
              {stats[stat] >= 0 ? `+${stats[stat]}` : stats[stat]}
            </div>
          </>
        );
        return canRoll ? (
          <button
            key={stat}
            type="button"
            onClick={() => onRoll(stat)}
            aria-label={`Roll ${stat}`}
            title={`Roll ${stat}`}
            className="text-center rounded border border-border hover:border-accent hover:bg-surface-hover transition-colors py-1"
          >
            {content}
          </button>
        ) : (
          <div key={stat} className="text-center py-1">{content}</div>
        );
      })}
    </div>
  );
}

/** The markdown textarea with Cancel / Save used for both player and keeper notes. */
export function NoteEditor({
  value,
  onChange,
  onCancel,
  onSave,
  saving,
  placeholder,
  borderClass,
}: {
  value: string;
  onChange: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  placeholder: string;
  borderClass: string;
}) {
  return (
    <div>
      <MarkdownField multiline
        value={value}
        onChange={onChange}
        className={`w-full bg-background border ${borderClass} rounded px-2 py-1.5 text-xs focus:outline-none focus:border-accent resize-y min-h-[60px]`}
        placeholder={placeholder}
        autoFocus
      />
      <div className="flex gap-2 mt-1">
        <button onClick={onCancel} className="text-xs text-muted hover:text-foreground">Cancel</button>
        <button
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1 text-xs bg-accent hover:bg-accent-hover text-white px-2 py-0.5 rounded disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          Save
        </button>
      </div>
    </div>
  );
}
