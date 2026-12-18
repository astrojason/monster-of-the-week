import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MarkdownEditor } from "./MarkdownEditor";

const surface = () => screen.getByRole("textbox", { name: "Notes" });

describe("MarkdownEditor", () => {
  it("shows Markdown formatted, named for assistive tech, and leaves the stored text alone", async () => {
    const onChange = vi.fn();
    render(<MarkdownEditor aria-label="Notes" value={"**Hex** and\nline two\n\n- a\n- b"} onChange={onChange} />);
    await waitFor(() => expect(surface()).toBeInTheDocument());
    expect(screen.getByText("Hex").tagName).toBe("STRONG");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports what the user types as Markdown", async () => {
    const onChange = vi.fn();
    render(<MarkdownEditor aria-label="Notes" value="hello" onChange={onChange} />);
    await waitFor(() => expect(surface()).toBeInTheDocument());
    // ProseMirror turns edits to the DOM into transactions, the way typing does.
    const text = surface().querySelector("p")!.firstChild as Text;
    text.data = "hello world";
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("hello world"));
  });

  it("shows a new value given from outside without reporting it back", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<MarkdownEditor aria-label="Notes" value="one" onChange={onChange} />);
    await waitFor(() => expect(surface()).toBeInTheDocument());
    rerender(<MarkdownEditor aria-label="Notes" value="two *new*" onChange={onChange} />);
    await waitFor(() => expect(screen.getByText("new").tagName).toBe("EM"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("asks for a link address in the app, not in a browser prompt", async () => {
    render(<MarkdownEditor aria-label="Notes" value="x" onChange={vi.fn()} />);
    await waitFor(() => expect(surface()).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(screen.getByRole("textbox", { name: "Link address" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox", { name: "Link address" })).toBeNull();
  });
});
