import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NotesSection } from "./NotesSection";

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ role: "keeper" }) }));

const show = (player: string, keeper = "") =>
  render(
    <NotesSection playerNotes={player} keeperNotes={keeper} onSavePlayerNotes={vi.fn()} onSaveKeeperNotes={vi.fn()} />
  );

describe("NotesSection markdown", () => {
  it("renders player and keeper notes as markdown", () => {
    show("## Clues\n\n- **muddy** boots", "~~red herring~~");
    expect(screen.getByRole("heading", { name: "Clues" })).toBeInTheDocument();
    expect(screen.getByRole("listitem").querySelector("strong")?.textContent).toBe("muddy");
    expect(screen.getByText("red herring").tagName).toBe("DEL");
  });

  it("keeps single line breaks, as notes did before", () => {
    const { container } = show("first\nsecond");
    expect(container.querySelector(".prose-dark br")).not.toBeNull();
  });

  it("opens links in a new tab and does not run raw HTML", () => {
    const { container } = show("[map](https://example.com) <img src=x onerror=alert(1)>");
    expect(screen.getByRole("link", { name: "map" })).toHaveAttribute("target", "_blank");
    expect(container.querySelector("img")).toBeNull();
  });

  it("still says when there are none", () => {
    show("");
    expect(screen.getByText("No player notes yet.")).toBeInTheDocument();
  });
});
