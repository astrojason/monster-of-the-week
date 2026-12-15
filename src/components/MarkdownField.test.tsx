import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MarkdownField } from "./MarkdownField";

function Harness(props: { multiline?: boolean; commaList?: boolean; initial?: string; onValue?: (v: string) => void }) {
  const [v, setV] = useState(props.initial ?? "");
  return (
    <MarkdownField
      aria-label="Field"
      multiline={props.multiline}
      commaList={props.commaList}
      value={v}
      onChange={(next) => {
        setV(next);
        props.onValue?.(next);
      }}
    />
  );
}

describe("MarkdownField", () => {
  it("starts in Write mode as an ordinary field", () => {
    render(<Harness initial="hi" />);
    expect(screen.getByRole("textbox", { name: "Field" })).toHaveValue("hi");
    expect(screen.getByRole("tab", { name: "Write" })).toHaveAttribute("aria-selected", "true");
  });

  it("previews a one-line field and goes back to editing without losing text", () => {
    render(<Harness initial="a **bold** name" />);
    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    fireEvent.click(screen.getByRole("tab", { name: "Write" }));
    expect(screen.getByRole("textbox", { name: "Field" })).toHaveValue("a **bold** name");
  });

  it("edits multi-line text live: Markdown shows formatted, and the Markdown tab shows the source", () => {
    const onValue = vi.fn();
    render(<Harness multiline initial={"**bold** and a list:\n\n- one"} onValue={onValue} />);
    expect(screen.getByRole("tab", { name: "Live" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("bold").tagName).toBe("STRONG");
    expect(screen.getByRole("listitem")).toHaveTextContent("one");
    // Opening a field must not rewrite what's stored.
    expect(onValue).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("tab", { name: "Markdown" }));
    expect(screen.getByRole("textbox", { name: "Field" })).toHaveValue("**bold** and a list:\n\n- one");

    fireEvent.change(screen.getByRole("textbox", { name: "Field" }), { target: { value: "now *italic*" } });
    fireEvent.click(screen.getByRole("tab", { name: "Live" }));
    expect(screen.getByText("italic").tagName).toBe("EM");
  });

  it("says so when there is nothing to preview", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.getByText("Nothing to preview.")).toBeInTheDocument();
  });

  it("previews a comma list as separate chips", () => {
    render(<Harness multiline commaList initial="*Hex*, Telepathy (a, b), `Sight`" />);
    fireEvent.click(screen.getByRole("tab", { name: "Preview" }));
    expect(screen.getByText("Hex").tagName).toBe("EM");
    expect(screen.getByText("Telepathy (a, b)")).toBeInTheDocument();
    expect(screen.getByText("Sight").tagName).toBe("CODE");
  });

  it("formats the selected text from the Markdown tab's toolbar", () => {
    const onValue = vi.fn();
    render(<Harness multiline initial="a big cat" onValue={onValue} />);
    fireEvent.click(screen.getByRole("tab", { name: "Markdown" }));
    const box = screen.getByRole("textbox", { name: "Field" }) as HTMLTextAreaElement;
    box.setSelectionRange(2, 5);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    expect(onValue).toHaveBeenLastCalledWith("a **big** cat");
  });

  it("shows the comma list preview for list fields, which are not edited live", () => {
    render(<Harness multiline commaList initial="a, b" />);
    expect(screen.queryByRole("tab", { name: "Live" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Preview" })).toBeInTheDocument();
  });

  it("offers no toolbar on one-line fields", () => {
    render(<Harness initial="x" />);
    expect(screen.queryByRole("toolbar")).toBeNull();
  });
});
