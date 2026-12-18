import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

const INLINE = ["strong", "em", "del", "code", "a", "br"];

interface MarkdownProps {
  text: string;
  className?: string;
  /** Emphasis, code and links only, for chips and one-line previews. */
  inline?: boolean;
  /** Turn off inside an element that is itself a link. */
  links?: boolean;
}

/** Renders user-written text. Raw HTML in it is not rendered. */
export function Markdown({ text, className = "", inline = false, links = true }: MarkdownProps) {
  const Wrapper = inline ? "span" : "div";
  return (
    <Wrapper className={`${inline ? "markdown-inline" : "prose-dark prose-notes"} break-words ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        allowedElements={inline ? INLINE : undefined}
        unwrapDisallowed={inline}
        components={{
          a: ({ href, title, children }) =>
            links ? (
              <a href={href} title={title} target="_blank" rel="noopener noreferrer">{children}</a>
            ) : (
              <>{children}</>
            ),
        }}
      >
        {text}
      </ReactMarkdown>
    </Wrapper>
  );
}
