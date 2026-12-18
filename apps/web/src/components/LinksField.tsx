"use client";

import { MarkdownField } from "./MarkdownField";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import type { HunterLink } from "@/lib/types";
import { STRIPE } from "@/lib/styles";
import { ConfirmDialog } from "./ConfirmDialog";

const INPUT = "min-w-0 bg-background border border-border rounded px-2 py-1 text-sm focus:outline-none focus:border-accent";

export function LinksField({ links, onChange }: { links: HunterLink[]; onChange: (links: HunterLink[]) => void }) {
  const [removing, setRemoving] = useState<number | null>(null);
  const remove = (index: number) => onChange(links.filter((_, i) => i !== index));
  const update = (index: number, change: Partial<HunterLink>) =>
    onChange(links.map((link, i) => (i === index ? { ...link, ...change } : link)));

  return (
    <fieldset>
      <legend className="block text-xs text-muted mb-1">Links</legend>
      {links.map((link, i) => (
        <div key={i} className={`flex gap-2 rounded p-1 ${STRIPE}`}>
          <div className="w-1/3 min-w-0">
            <MarkdownField
              value={link.name}
              onChange={(v) => update(i, { name: v })}
              aria-label={`Link ${i + 1} name`}
              placeholder="Name"
              className={`w-full ${INPUT}`}
            />
          </div>
          <input
            value={link.url}
            onChange={(e) => update(i, { url: e.target.value })}
            aria-label={`Link ${i + 1} target`}
            placeholder="https://…"
            className={`flex-1 ${INPUT}`}
          />
          <button
            type="button"
            onClick={() => (link.name || link.url ? setRemoving(i) : remove(i))}
            aria-label={`Remove link ${i + 1}`}
            className="text-muted hover:text-danger"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...links, { name: "", url: "" }])}
        className="mt-1 flex items-center gap-1 text-xs text-accent hover:text-accent-hover"
      >
        <Plus className="w-3.5 h-3.5" />
        Add link
      </button>
      {removing !== null && (
        <ConfirmDialog
          title="Remove link"
          message={`"${links[removing].name || links[removing].url}" will be removed once you save.`}
          confirmLabel="Remove link"
          onClose={() => setRemoving(null)}
          onConfirm={async () => remove(removing)}
        />
      )}
    </fieldset>
  );
}
