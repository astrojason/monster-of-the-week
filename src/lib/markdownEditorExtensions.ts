import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { Placeholder } from "@tiptap/extensions";
import { TableKit } from "@tiptap/extension-table";

/**
 * The live editor's schema. It is limited to what the app's Markdown renderer shows (GFM, with single
 * newlines as line breaks, no raw HTML), so whatever is saved displays the way it was edited.
 */
export function markdownExtensions(placeholder = "") {
  return [
    // Underline has no Markdown form, so it is left out rather than saved as raw HTML.
    StarterKit.configure({ underline: false, link: { openOnClick: false, autolink: true } }),
    TableKit,
    Placeholder.configure({ placeholder }),
    Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  ];
}
