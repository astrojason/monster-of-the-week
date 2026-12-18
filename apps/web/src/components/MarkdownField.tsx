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

/**
 * Any field whose text is displayed as Markdown.
 * - Multi-line text is edited live (formatted as you type); the "Markdown" tab edits the source instead.
 * - One-line fields and comma lists are plain inputs with a Preview tab showing how they will be displayed.
 */
export function MarkdownField({ value, onChange, multiline = false, commaList = false, className = "", ...field }: MarkdownFieldProps) {
  // Live editing suits prose, not a one-line name or a comma-separated list.
  const live = multiline && !commaList;
  const [mode, setMode] = useState<"live" | "write" | "preview">(live ? "live" : "write");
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

  const tab = (m: "live" | "write" | "preview", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => setMode(m)}
      className={`px-2 py-0.5 rounded text-xs transition-colors ${
        mode === m ? "bg-accent/15 text-accent font-medium" : "text-muted hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );

  let preview;
  if (!value.trim()) {
    preview = <p className="text-xs text-muted italic">Nothing to preview.</p>;
  } else if (commaList) {
    preview = (
      <div className="flex flex-wrap gap-1">
        {splitCommaList(value).map((item, i) => (
          <span key={i} className="text-xs bg-background border border-border px-2 py-0.5 rounded">
            <Markdown inline links={false} text={item} />
          </span>
        ))}
      </div>
    );
  } else if (multiline) {
    preview = <Markdown text={value} className="text-sm" />;
  } else {
    preview = <Markdown inline links={false} text={value} className="text-sm" />;
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div role="tablist" aria-label="Edit mode" className="flex gap-1">
          {live ? tab("live", "Live") : tab("write", "Write")}
          {live ? tab("write", "Markdown") : tab("preview", "Preview")}
        </div>
        {mode === "write" && multiline && (
          <div className="flex gap-0.5" role="toolbar" aria-label="Formatting">
            {TOOLS.map(({ format: f, label, Icon }) => (
              <button
                key={f}
                type="button"
                onClick={() => format(f)}
                aria-label={label}
                title={label}
                className="p-1 rounded text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        )}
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
          {preview}
        </div>
      )}
    </div>
  );
}
