"use client";

import { useRef, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Bold, Code, Italic, Link2, List, Strikethrough } from "lucide-react";
import { applyFormat, type MarkdownFormat } from "@/lib/markdownFormat";
import { splitCommaList } from "@/lib/commaList";
import { Markdown } from "./Markdown";
import { MarkdownEditor } from "./MarkdownEditor";

const TOOLS: { format: MarkdownFormat; label: string; Icon: typeof Bold }[] = [
  { format: "bold", label: "Bold", Icon: Bold },
  { format: "italic", label: "Italic", Icon: Italic },
  { format: "strike", label: "Strikethrough", Icon: Strikethrough },
  { format: "code", label: "Code", Icon: Code },
  { format: "link", label: "Link", Icon: Link2 },
  { format: "list", label: "Bulleted list", Icon: List },
];

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value">;

interface MarkdownFieldProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  /** A textarea with a formatting toolbar and a full preview; otherwise a one-line input with an inline preview. */
  multiline?: boolean;
  /** The value is a comma-separated list; the preview shows each item the way it will be displayed. */
  commaList?: boolean;
}

type Mode = "live" | "write" | "preview";

function ModeTab({ current, mode, label, onSelect }: { current: Mode; mode: Mode; label: string; onSelect: (mode: Mode) => void }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={current === mode}
      onClick={() => onSelect(mode)}
      className={`px-2 py-0.5 rounded text-xs transition-colors ${
        current === mode ? "bg-accent/15 text-accent font-medium" : "text-muted hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}

function FormatToolbar({ onFormat }: { onFormat: (format: MarkdownFormat) => void }) {
  return (
    <div className="flex gap-0.5" role="toolbar" aria-label="Formatting">
      {TOOLS.map(({ format, label, Icon }) => (
        <button
          key={format}
          type="button"
          onClick={() => onFormat(format)}
          aria-label={label}
          title={label}
          className="p-1 rounded text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
        >
          <Icon className="w-3.5 h-3.5" />
        </button>
      ))}
    </div>
  );
}

/** How the field's text will be displayed: each list item, a full block, or one inline line. */
function FieldPreview({ value, commaList, multiline }: { value: string; commaList: boolean; multiline: boolean }) {
  if (!value.trim()) return <p className="text-xs text-muted italic">Nothing to preview.</p>;
  if (commaList) {
    return (
      <div className="flex flex-wrap gap-1">
        {splitCommaList(value).map((item, i) => (
          <span key={i} className="text-xs bg-background border border-border px-2 py-0.5 rounded">
            <Markdown inline links={false} text={item} />
          </span>
        ))}
      </div>
    );
  }
  if (multiline) return <Markdown text={value} className="text-sm" />;
  return <Markdown inline links={false} text={value} className="text-sm" />;
}

/**
 * Any field whose text is displayed as Markdown.
 * - Multi-line text is edited live (formatted as you type); the "Markdown" tab edits the source instead.
 * - One-line fields and comma lists are plain inputs with a Preview tab showing how they will be displayed.
 */
export function MarkdownField({ value, onChange, multiline = false, commaList = false, className = "", ...field }: MarkdownFieldProps) {
  // Live editing suits prose, not a one-line name or a comma-separated list.
  const live = multiline && !commaList;
  const [mode, setMode] = useState<Mode>(live ? "live" : "write");
  const ref = useRef<HTMLTextAreaElement>(null);

  const format = (f: MarkdownFormat) => {
    const el = ref.current;
    if (!el) return;
    const edit = applyFormat(value, el.selectionStart, el.selectionEnd, f);
    onChange(edit.value);
    // The textarea only has the new text after React re-renders it.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(edit.start, edit.end);
    });
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div role="tablist" aria-label="Edit mode" className="flex gap-1">
          <ModeTab current={mode} mode={live ? "live" : "write"} label={live ? "Live" : "Write"} onSelect={setMode} />
          <ModeTab current={mode} mode={live ? "write" : "preview"} label={live ? "Markdown" : "Preview"} onSelect={setMode} />
        </div>
        {mode === "write" && multiline && <FormatToolbar onFormat={format} />}
      </div>
      {mode === "live" ? (
        <MarkdownEditor
          value={value}
          onChange={onChange}
          placeholder={field.placeholder}
          aria-label={field["aria-label"] ?? (field.id ? undefined : field.placeholder)}
          labelFor={field.id}
          autoFocus={field.autoFocus}
          className={
            className.includes("text-xs")
              ? "min-h-[60px] px-2 py-1.5 text-xs"
              : "min-h-[80px] px-3 py-2 text-sm"
          }
        />
      ) : mode === "write" ? (
        multiline ? (
          <textarea {...field} ref={ref} value={value} onChange={(e) => onChange(e.target.value)} className={className} />
        ) : (
          <input {...field} value={value} onChange={(e) => onChange(e.target.value)} className={className} />
        )
      ) : (
        <div
          aria-label="Preview"
          className={`bg-background border border-border rounded px-3 py-2 min-h-[2.25rem] ${multiline ? "min-h-[60px]" : ""}`}
        >
          <FieldPreview value={value} commaList={commaList} multiline={multiline} />
        </div>
      )}
    </div>
  );
}
