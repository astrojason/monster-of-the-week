"use client";

import { MarkdownField } from "./MarkdownField";
import { useState } from "react";
import { STRIPE } from "@/lib/styles";
import { ConfirmDialog } from "./ConfirmDialog";
import { Markdown } from "./Markdown";
import { Plus, X } from "lucide-react";
import type {
  PlaybookOptionField,
  PlaybookOptionSection,
  PlaybookOptionValues,
  SectionValues,
} from "@/lib/playbookOptions";

const CUSTOM_CHOICE = "Write in...";

interface PlaybookOptionsFieldsProps {
  sections: PlaybookOptionSection[];
  values: PlaybookOptionValues;
  onChange: (values: PlaybookOptionValues) => void;
}

export function PlaybookOptionsFields({ sections, values, onChange }: PlaybookOptionsFieldsProps) {
  if (sections.length === 0) return null;

  return (
    <div className="space-y-4">
      {sections.map((section) =>
        section.kind === "repeatable" ? (
          <RepeatableSection
            key={section.key}
            section={section}
            entries={(values[section.key] as SectionValues[]) || []}
            onChange={(entries) => onChange({ ...values, [section.key]: entries })}
          />
        ) : (
          <FieldsSection
            key={section.key}
            section={section}
            values={(values[section.key] as SectionValues) || {}}
            onChange={(sectionValues) => onChange({ ...values, [section.key]: sectionValues })}
          />
        )
      )}
    </div>
  );
}

function FieldsSection({
  section,
  values,
  onChange,
}: {
  section: Extract<PlaybookOptionSection, { kind: "fields" }>;
  values: SectionValues;
  onChange: (values: SectionValues) => void;
}) {
  return (
    <fieldset className="border border-border rounded-lg p-3">
      <legend className="text-sm font-medium px-1">{section.label}</legend>
      {section.description && <Markdown text={section.description} className="prose-muted text-xs mb-2" />}
      <div className="space-y-3">
        {section.fields.map((field) => (
          <Field
            key={field.key}
            field={field}
            value={values[field.key] || []}
            onChange={(v) => onChange({ ...values, [field.key]: v })}
          />
        ))}
      </div>
    </fieldset>
  );
}

function RepeatableSection({
  section,
  entries,
  onChange,
}: {
  section: Extract<PlaybookOptionSection, { kind: "repeatable" }>;
  entries: SectionValues[];
  onChange: (entries: SectionValues[]) => void;
}) {
  const [removing, setRemoving] = useState<number | null>(null);
  const remove = (index: number) => onChange(entries.filter((_, idx) => idx !== index));
  const hasContent = (entry: SectionValues) => Object.values(entry).some((v) => v.length > 0);

  return (
    <fieldset className="border border-border rounded-lg p-3">
      <legend className="text-sm font-medium px-1">{section.label}</legend>
      {section.description && <Markdown text={section.description} className="prose-muted text-xs mb-2" />}
      <div className="space-y-3">
        {entries.map((entry, i) => (
          <div key={i} className={`border border-border rounded p-2 relative ${STRIPE}`}>
            <button
              type="button"
              onClick={() => (hasContent(entry) ? setRemoving(i) : remove(i))}
              className="absolute top-1 right-1 text-muted hover:text-danger p-1"
              aria-label={`Remove ${section.itemLabel} ${i + 1}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <p className="text-xs text-muted mb-2">
              {section.itemLabel} {i + 1}
            </p>
            <div className="space-y-3 pr-6">
              {section.fields.map((field) => (
                <Field
                  key={field.key}
                  field={field}
                  value={entry[field.key] || []}
                  onChange={(v) =>
                    onChange(entries.map((e, idx) => (idx === i ? { ...e, [field.key]: v } : e)))
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...entries, {}])}
        disabled={entries.length >= section.max}
        className="mt-2 flex items-center gap-1 text-xs text-accent hover:text-accent-hover disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Plus className="w-3.5 h-3.5" />
        Add {section.itemLabel}
      </button>
      {removing !== null && (
        <ConfirmDialog
          title={`Remove ${section.itemLabel} ${removing + 1}`}
          message="Everything filled in for this entry will be lost."
          confirmLabel="Remove"
          onClose={() => setRemoving(null)}
          onConfirm={async () => remove(removing)}
        />
      )}
    </fieldset>
  );
}

interface FieldInputProps {
  field: PlaybookOptionField;
  value: string[];
  onChange: (value: string[]) => void;
}

const INPUT = "bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent";
const single = (v: string) => (v ? [v] : []);

function FieldLabel({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="block text-xs text-muted mb-1">
      {children}
    </label>
  );
}

function TextField({ field, value, onChange }: FieldInputProps) {
  const id = `pbfield-${field.key}`;
  return (
    <div>
      <FieldLabel id={id}>{field.label}</FieldLabel>
      <MarkdownField multiline
        id={id}
        value={value[0] || ""}
        onChange={(v) => onChange(single(v))}
        placeholder={field.placeholder}
        rows={2}
        className={`w-full ${INPUT}`}
      />
    </div>
  );
}

function NumberField({ field, value, onChange }: FieldInputProps) {
  const id = `pbfield-${field.key}`;
  return (
    <div>
      <FieldLabel id={id}>{field.label}</FieldLabel>
      <input
        id={id}
        type="number"
        min={0}
        max={field.max}
        value={value[0] || ""}
        onChange={(e) => onChange(single(e.target.value))}
        className={`w-24 ${INPUT}`}
      />
    </div>
  );
}

function SelectField({ field, value, onChange }: FieldInputProps) {
  const id = `pbfield-${field.key}`;
  const [customMode, setCustomMode] = useState(false);
  const current = value[0] || "";
  const isCustom = customMode || (field.allowCustom && current !== "" && !(field.choices || []).includes(current));

  const choose = (picked: string) => {
    setCustomMode(picked === CUSTOM_CHOICE);
    onChange(picked === CUSTOM_CHOICE ? [] : single(picked));
  };

  return (
    <div>
      <FieldLabel id={id}>{field.label}</FieldLabel>
      <select id={id} value={isCustom ? CUSTOM_CHOICE : current} onChange={(e) => choose(e.target.value)} className={`w-full ${INPUT}`}>
        <option value="">Choose...</option>
        {(field.choices || []).map((choice) => (
          <option key={choice} value={choice}>
            {choice}
          </option>
        ))}
        {field.allowCustom && <option value={CUSTOM_CHOICE}>{CUSTOM_CHOICE}</option>}
      </select>
      {isCustom && (
        <MarkdownField
          type="text"
          value={current}
          onChange={(v) => onChange(single(v))}
          placeholder={`Write in ${field.label.toLowerCase()}`}
          autoFocus
          className={`mt-1 w-full ${INPUT}`}
        />
      )}
    </div>
  );
}

function MultiSelectField({ field, value, onChange }: FieldInputProps) {
  const atLimit = field.pick != null && value.length >= field.pick;
  return (
    <div>
      <p className="text-xs text-muted mb-1">
        {field.label}
        {field.pick != null && ` (${value.length}/${field.pick})`}
      </p>
      <div>
        {(field.choices || []).map((choice) => {
          const checked = value.includes(choice);
          return (
            <label key={choice} className={`flex items-start gap-2 text-sm rounded px-1 py-0.5 ${STRIPE}`}>
              <input
                type="checkbox"
                checked={checked}
                disabled={!checked && atLimit}
                onChange={(e) =>
                  onChange(e.target.checked ? [...value, choice] : value.filter((v) => v !== choice))
                }
                className="mt-0.5"
              />
              <span>{choice}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

const FIELD_KINDS = {
  text: TextField,
  number: NumberField,
  select: SelectField,
  multiselect: MultiSelectField,
} as const;

function Field(props: FieldInputProps) {
  const Input = FIELD_KINDS[props.field.kind];
  return <Input {...props} />;
}
