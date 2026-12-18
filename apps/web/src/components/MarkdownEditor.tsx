"use client";

import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { Bold, Code, Italic, Link2, List, ListOrdered, Quote, Strikethrough } from "lucide-react";
import { markdownExtensions } from "@/lib/markdownEditorExtensions";

interface MarkdownEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  "aria-label"?: string;
  /** id of a <label for> that names this editor; a label can't target an editable div, so its text is copied over. */
  labelFor?: string;
  autoFocus?: boolean;
  /** Styles for the editing surface (padding, text size, minimum height). */
  className?: string;
}

/** A link target as typed: no scheme means a web address. */
const withScheme = (url: string) => (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("/") ? url : `https://${url}`);

/**
 * A live Markdown editor: text is formatted as you type, and the saved value is Markdown.
 * The text is only reported back when the user changes it, so opening a field never rewrites its content.
 */
export function MarkdownEditor({
  value,
  onChange,
  placeholder = "",
  "aria-label": ariaLabel,
  labelFor,
  autoFocus = false,
  className = "min-h-[80px] px-3 py-2 text-sm",
}: MarkdownEditorProps) {
  const [linkUrl, setLinkUrl] = useState<string | null>(null);
  // The last Markdown this editor reported (or was given), to tell the user's own edits from outside changes.
  const current = useRef(value);

  const editor = useEditor({
    extensions: markdownExtensions(placeholder),
    content: value,
    contentType: "markdown",
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    autofocus: autoFocus ? "end" : false,
    editorProps: {
      attributes: {
        class: `prose-dark prose-notes ${className}`,
        role: "textbox",
        "aria-multiline": "true",
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      },
    },
    onUpdate: ({ editor: e }) => {
      current.current = e.getMarkdown().trim();
      onChange(current.current);
    },
  });

  useEffect(() => {
    if (!editor || value === current.current) return;
    current.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    if (!editor || ariaLabel || !labelFor) return;
    const label = Array.from(document.querySelectorAll("label")).find((l) => l.htmlFor === labelFor);
    if (label?.textContent) editor.view.dom.setAttribute("aria-label", label.textContent.trim());
  }, [editor, ariaLabel, labelFor]);

  if (!editor) return <div className="min-h-[80px]" />;

  const tools = [
    { label: "Bold", Icon: Bold, active: editor.isActive("bold"), run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", Icon: Italic, active: editor.isActive("italic"), run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Strikethrough", Icon: Strikethrough, active: editor.isActive("strike"), run: () => editor.chain().focus().toggleStrike().run() },
    { label: "Code", Icon: Code, active: editor.isActive("code"), run: () => editor.chain().focus().toggleCode().run() },
    {
      label: "Link",
      Icon: Link2,
      active: editor.isActive("link") || linkUrl !== null,
      run: () => setLinkUrl(linkUrl === null ? ((editor.getAttributes("link").href as string) ?? "") : null),
    },
    { label: "Bulleted list", Icon: List, active: editor.isActive("bulletList"), run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Numbered list", Icon: ListOrdered, active: editor.isActive("orderedList"), run: () => editor.chain().focus().toggleOrderedList().run() },
    { label: "Quote", Icon: Quote, active: editor.isActive("blockquote"), run: () => editor.chain().focus().toggleBlockquote().run() },
  ];

  const applyLink = () => {
    const url = (linkUrl ?? "").trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    (url ? chain.setLink({ href: withScheme(url) }) : chain.unsetLink()).run();
    setLinkUrl(null);
  };

  return (
    <div className="bg-background border border-border rounded focus-within:border-accent">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-0.5 border-b border-border px-1 py-0.5">
        {tools.map(({ label, Icon, active, run }) => (
          <button
            key={label}
            type="button"
            // Keeps the editor's selection when a button is pressed.
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className={`p-1 rounded transition-colors ${
              active ? "bg-accent/20 text-accent" : "text-muted hover:text-foreground hover:bg-surface-hover"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        ))}
      </div>
      {linkUrl !== null && (
        <div className="flex items-center gap-2 border-b border-border px-2 py-1">
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
            }}
            aria-label="Link address"
            placeholder="https://… (empty removes the link)"
            autoFocus
            className="flex-1 min-w-0 bg-surface border border-border rounded px-2 py-0.5 text-xs focus:outline-none focus:border-accent"
          />
          <button type="button" onClick={applyLink} className="text-xs text-accent hover:text-accent-hover">
            Apply
          </button>
          <button type="button" onClick={() => setLinkUrl(null)} className="text-xs text-muted hover:text-foreground">
            Cancel
          </button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
