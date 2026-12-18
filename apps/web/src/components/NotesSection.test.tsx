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

describe("NotesSection keeper notes loading", () => {
  it("shows a spinner and no Edit button until the keeper notes have loaded", () => {
    render(
      <NotesSection
        playerNotes=""
        keeperNotes=""
        keeperNotesLoading
        onSavePlayerNotes={vi.fn()}
        onSaveKeeperNotes={vi.fn()}
      />
    );
    expect(screen.getByRole("status", { name: "Loading keeper notes" })).toBeInTheDocument();
    // Only the player notes can be edited; editing unloaded keeper notes could overwrite them.
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(1);
  });
});

describe("NotesSection when keeper notes failed to load", () => {
  it("explains and offers no Edit for them, so unloaded notes can't be overwritten", () => {
    render(
      <NotesSection
        playerNotes=""
        keeperNotes=""
        keeperNotesFailed
        onSavePlayerNotes={vi.fn()}
        onSaveKeeperNotes={vi.fn()}
      />
    );
    expect(screen.getByText(/couldn't load the keeper notes/i)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Edit" })).toHaveLength(1);
  });
});
