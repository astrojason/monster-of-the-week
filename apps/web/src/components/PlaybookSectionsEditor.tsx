"use client";

import { MarkdownField } from "./MarkdownField";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PlaybookOptionField, PlaybookOptionFieldKind, PlaybookOptionSection } from "@/lib/playbookOptions";
import { parseSections } from "@/lib/parseSections";
import { errorMessage } from "@/lib/errors";
import { STRIPE } from "@/lib/styles";
import { ConfirmDialog } from "./ConfirmDialog";
import { ErrorToast } from "./ErrorToast";

const INPUT = "w-full bg-background border border-border rounded px-2 py-1 text-sm focus:outline-none focus:border-accent";
const ADD = "flex items-center gap-1 text-xs text-accent hover:text-accent-hover";

// Keys are never shown or edited: hunters' saved picks are stored under them.
function newKey(prefix: string, taken: { key: string }[]) {
  let n = taken.length + 1;
  while (taken.some((t) => t.key === `${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

const toNumber = (value: string) => (value === "" ? undefined : Number(value));

function Labeled({ text, name, children }: { text: string; name: string; children: (name: string) => React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-muted mb-1">{text}</span>
      {children(name)}
    </label>
  );
}

function FieldEditor({
  field,
  name,
  onChange,
  onRemove,
}: {
  field: PlaybookOptionField;
  name: string;
  onChange: (field: PlaybookOptionField) => void;
  onRemove: () => void;
}) {
  const hasChoices = field.kind === "select" || field.kind === "multiselect";
  return (
    <div className={`space-y-2 rounded p-2 ${STRIPE}`}>
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <Labeled text="Field label" name={`${name} label`}>
            {(aria) => (
              <input aria-label={aria} value={field.label} onChange={(e) => onChange({ ...field, label: e.target.value })} className={INPUT} />
            )}
          </Labeled>
        </div>
        <Labeled text="Type" name={`${name} type`}>
          {(aria) => (
            <select
              aria-label={aria}
              value={field.kind}
              onChange={(e) => onChange({ ...field, kind: e.target.value as PlaybookOptionFieldKind })}
              className={INPUT}
            >
              <option value="select">Pick one</option>
              <option value="multiselect">Pick several</option>
              <option value="text">Text</option>
              <option value="number">Number</option>
            </select>
          )}
        </Labeled>
        <button type="button" onClick={onRemove} aria-label={`Remove ${name.toLowerCase()}`} className="text-muted hover:text-danger p-1">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {hasChoices && (
        <Labeled text="Choices (one per line)" name={`${name} choices`}>
          {(aria) => (
            <textarea
              aria-label={aria}
              value={(field.choices || []).join("\n")}
              onChange={(e) => onChange({ ...field, choices: e.target.value.split("\n") })}
              rows={4}
              className={INPUT}
            />
          )}
        </Labeled>
      )}
      {field.kind === "multiselect" && (
        <Labeled text="How many to pick (blank for any)" name={`${name} pick`}>
          {(aria) => (
            <input aria-label={aria} type="number" min={1} value={field.pick ?? ""} onChange={(e) => onChange({ ...field, pick: toNumber(e.target.value) })} className={INPUT} />
          )}
        </Labeled>
      )}
      {field.kind === "select" && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={!!field.allowCustom} onChange={(e) => onChange({ ...field, allowCustom: e.target.checked })} />
          Allow a write-in answer
        </label>
      )}
      {field.kind === "text" && (
        <Labeled text="Placeholder" name={`${name} placeholder`}>
          {(aria) => (
            <input aria-label={aria} value={field.placeholder ?? ""} onChange={(e) => onChange({ ...field, placeholder: e.target.value })} className={INPUT} />
          )}
        </Labeled>
      )}
      {field.kind === "number" && (
        <Labeled text="Maximum" name={`${name} maximum`}>
          {(aria) => (
            <input aria-label={aria} type="number" min={0} value={field.max ?? ""} onChange={(e) => onChange({ ...field, max: toNumber(e.target.value) })} className={INPUT} />
          )}
        </Labeled>
      )}
    </div>
  );
}

/** Form editing for the same draft the JSON view edits. */
export function PlaybookSectionsEditor({ json, onChange }: { json: string; onChange: (json: string) => void }) {
  const [removing, setRemoving] = useState<{ section: number; field?: number; label: string } | null>(null);
  if (!json) return null;

  let sections: PlaybookOptionSection[];
  try {
    sections = parseSections(json);
  } catch (err) {
    return (
      <>
        <p className="text-sm text-muted">These sections can&apos;t be shown. Fix them in Edit JSON.</p>
        <ErrorToast error={errorMessage(err)} />
      </>
    );
  }

  const save = (next: PlaybookOptionSection[]) => onChange(JSON.stringify(next, null, 2));
  const update = (index: number, section: PlaybookOptionSection) =>
    save(sections.map((s, i) => (i === index ? section : s)));

  const removeTarget = removing?.field === undefined ? "section" : "field";

  return (
    <div className="space-y-4">
      {sections.map((section, i) => {
        const name = `Section ${i + 1}`;
        return (
          <fieldset key={section.key} className="border border-border rounded-lg p-3 space-y-3">
            <legend className="text-sm font-medium px-1">{name}</legend>
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Labeled text="Title" name={`${name} title`}>
                  {(aria) => (
                    <input aria-label={aria} value={section.label} onChange={(e) => update(i, { ...section, label: e.target.value })} className={INPUT} />
                  )}
                </Labeled>
              </div>
              <button type="button" onClick={() => setRemoving({ section: i, label: section.label })} aria-label={`Remove section ${i + 1}`} className="text-muted hover:text-danger p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <Labeled text="Description" name={`${name} description`}>
              {(aria) => (
                <MarkdownField multiline aria-label={aria} value={section.description ?? ""} onChange={(v) => update(i, { ...section, description: v })} rows={2} className={INPUT} />
              )}
            </Labeled>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={section.kind === "repeatable"}
                onChange={(e) =>
                  update(
                    i,
                    e.target.checked
                      ? { itemLabel: "Item", min: 0, max: 1, ...section, kind: "repeatable" }
                      : { ...section, kind: "fields" }
                  )
                }
              />
              Players can add several of these
            </label>
            {section.kind === "repeatable" && (
              <div className="flex gap-2">
                <div className="flex-1">
                  <Labeled text="Item name" name={`${name} item name`}>
                    {(aria) => (
                      <input aria-label={aria} value={section.itemLabel} onChange={(e) => update(i, { ...section, itemLabel: e.target.value })} className={INPUT} />
                    )}
                  </Labeled>
                </div>
                <Labeled text="Most allowed" name={`${name} most allowed`}>
                  {(aria) => (
                    <input aria-label={aria} type="number" min={1} value={section.max} onChange={(e) => update(i, { ...section, max: Number(e.target.value) })} className={INPUT} />
                  )}
                </Labeled>
              </div>
            )}
            <div>
              {section.fields.map((field, j) => (
                <FieldEditor
                  key={field.key}
                  field={field}
                  name={`${name} field ${j + 1}`}
                  onChange={(next) => update(i, { ...section, fields: section.fields.map((f, k) => (k === j ? next : f)) })}
                  onRemove={() => setRemoving({ section: i, field: j, label: field.label })}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                update(i, {
                  ...section,
                  fields: [...section.fields, { key: newKey("field", section.fields), label: "", kind: "text" }],
                })
              }
              aria-label={`Add field to section ${i + 1}`}
              className={ADD}
            >
              <Plus className="w-3.5 h-3.5" />
              Add field
            </button>
          </fieldset>
        );
      })}
      <button
        type="button"
        onClick={() => save([...sections, { key: newKey("section", sections), label: "", kind: "fields", fields: [] }])}
        className={ADD}
      >
        <Plus className="w-3.5 h-3.5" />
        Add section
      </button>

      {removing && (
        <ConfirmDialog
          title={`Remove ${removeTarget}`}
          message={`"${removing.label || "Untitled"}" will be removed once you save, and hunters' picks for it will no longer show.`}
          confirmLabel={`Remove ${removeTarget}`}
          onClose={() => setRemoving(null)}
          onConfirm={async () =>
            save(
              removing.field === undefined
                ? sections.filter((_, i) => i !== removing.section)
                : sections.map((s, i) =>
                    i === removing.section ? { ...s, fields: s.fields.filter((_, j) => j !== removing.field) } : s
                  )
            )
          }
        />
      )}
    </div>
  );
}
