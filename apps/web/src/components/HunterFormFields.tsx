"use client";

import { MarkdownField } from "./MarkdownField";

export interface HunterFormValues {
  charm: number;
  cool: number;
  sharp: number;
  tough: number;
  weird: number;
  moves: string;
  gear: string;
  options: string;
  notes: string;
}

const STATS = ["charm", "cool", "sharp", "tough", "weird"] as const;
const INPUT = "w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent";

interface Props<T extends HunterFormValues> {
  form: T;
  setForm: (form: T) => void;
  /** Distinguishes the "other options" field id between the create and edit dialogs. */
  optionsId: string;
  /** The create dialog hints at the format; the edit dialog already has values. */
  hints?: boolean;
  notesRows: number;
}

function CommaField<T extends HunterFormValues>({
  label,
  field,
  form,
  setForm,
  id,
  placeholder,
}: {
  label: string;
  field: "moves" | "gear" | "options";
  form: T;
  setForm: (form: T) => void;
  id?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs text-muted mb-1">{label} (comma-separated)</label>
      <MarkdownField multiline commaList
        id={id}
        value={form[field]}
        onChange={(v) => setForm({ ...form, [field]: v })}
        className={INPUT}
        rows={2}
        placeholder={placeholder}
      />
    </div>
  );
}

/** Stats and moves/gear, shared by the create and edit dialogs. */
export function HunterStatsMovesGear<T extends HunterFormValues>({
  form,
  setForm,
  hints,
}: Pick<Props<T>, "form" | "setForm" | "hints">) {
  return (
    <>
      <div>
        <label className="block text-xs text-muted mb-1">Stats</label>
        <div className="grid grid-cols-5 gap-2">
          {STATS.map((stat) => (
            <div key={stat}>
              <label className="block text-xs text-center text-muted capitalize">{stat}</label>
              <input
                type="number"
                value={form[stat]}
                onChange={(e) => setForm({ ...form, [stat]: parseInt(e.target.value) || 0 })}
                className="w-full bg-background border border-border rounded px-2 py-1 text-sm text-center focus:outline-none focus:border-accent"
                min={-3}
                max={3}
              />
            </div>
          ))}
        </div>
      </div>
      <CommaField label="Moves" field="moves" form={form} setForm={setForm} placeholder={hints ? "Move 1, Move 2" : undefined} />
      <CommaField label="Gear" field="gear" form={form} setForm={setForm} placeholder={hints ? "Item 1, Item 2" : undefined} />
    </>
  );
}

/** Free-form other options and notes, shared by the create and edit dialogs. */
export function HunterOptionsNotes<T extends HunterFormValues>({
  form,
  setForm,
  optionsId,
  notesRows,
}: Pick<Props<T>, "form" | "setForm" | "optionsId" | "notesRows">) {
  return (
    <>
      <CommaField
        label="Other options"
        field="options"
        form={form}
        setForm={setForm}
        id={optionsId}
        placeholder="Anything not covered above"
      />
      <div>
        <label className="block text-xs text-muted mb-1">Notes</label>
        <MarkdownField multiline
          value={form.notes}
          onChange={(v) => setForm({ ...form, notes: v })}
          className={INPUT}
          rows={notesRows}
        />
      </div>
    </>
  );
}
