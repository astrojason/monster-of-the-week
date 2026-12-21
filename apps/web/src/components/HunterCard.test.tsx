import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { HunterCard } from "./HunterCard";
import { useAuth } from "@/lib/auth";
import type { Hunter } from "@/lib/types";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));

vi.mock("firebase/firestore", () => ({
  doc: vi.fn(),
  updateDoc: vi.fn(),
  addDoc: vi.fn(),
  collection: vi.fn(),
}));

import { updateDoc } from "firebase/firestore";
import { loadKeeperNotes, saveKeeperNotes } from "@/lib/keeperNotes";

vi.mock("@/lib/keeperNotes", () => ({
  loadKeeperNotes: vi.fn().mockResolvedValue(""),
  saveKeeperNotes: vi.fn(),
}));

vi.mock("./ImageUpload", () => ({
  ImageUpload: () => <div data-testid="image-upload" />,
}));

vi.mock("./HunterEditModal", () => ({
  HunterEditModal: () => <div data-testid="hunter-edit-modal" />,
}));

const mockedUseAuth = vi.mocked(useAuth);

function makeHunter(overrides: Partial<Hunter> = {}): Hunter {
  return {
    id: "h1",
    name: "Alma",
    playbook: "Spooky",
    playedBy: "Steve",
    stats: { charm: 0, cool: 0, sharp: 0, tough: 0, weird: 0 },
    moves: [],
    gear: [],
    options: [],
    playbookOptions: {},
    luck: 0,
    harm: 0,
    experience: 0,
    notes: "",
    playerNotes: "",
    keeperNotes: "",
    imageUrl: "",
    imageData: "",
    playerEmails: [],
    ...overrides,
  };
}

describe("HunterCard options display", () => {
  beforeEach(() => {
    mockedUseAuth.mockReset();
    mockedUseAuth.mockReturnValue({
      user: { email: "steve@example.com" } as never,
      role: "player",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
  });

  it("shows freeform other-options text alongside moves and gear", () => {
    render(
      <HunterCard
        hunter={makeHunter({ options: ["Homebrew perk", "Extra flavor"] })}
        onUpdate={vi.fn()}
      />
    );
    expect(screen.getByText("Other Options")).toBeInTheDocument();
    expect(screen.getByText("Homebrew perk")).toBeInTheDocument();
    expect(screen.getByText("Extra flavor")).toBeInTheDocument();
  });

  it("hides the other-options section when there are none", () => {
    render(<HunterCard hunter={makeHunter({ options: [] })} onUpdate={vi.fn()} />);
    expect(screen.queryByText("Other Options")).not.toBeInTheDocument();
  });

  it("shows a readable summary of the playbook's structured picks, using the current (possibly overridden) schema", () => {
    render(
      <HunterCard
        hunter={makeHunter({
          playbook: "Chosen",
          playbookOptions: { fate: { "found-out": ["Trained from birth"] } },
        })}
        onUpdate={vi.fn()}
      />
    );
    expect(screen.getByText("Character Options")).toBeInTheDocument();
    expect(screen.getByText(/Fate: How You Found Out: Trained from birth/)).toBeInTheDocument();
  });

  it("relabels a structured pick according to a keeper-supplied override schema", () => {
    render(
      <HunterCard
        hunter={makeHunter({
          playbook: "Chosen",
          playbookOptions: { fate: { "found-out": ["Trained from birth"] } },
        })}
        optionOverrides={{
          chosen: [
            {
              key: "fate",
              label: "Corrected Fate Label",
              kind: "fields",
              fields: [{ key: "found-out", label: "Corrected Field Label", kind: "text" }],
            },
          ],
        }}
        onUpdate={vi.fn()}
      />
    );
    expect(screen.getByText(/Corrected Fate Label: Corrected Field Label: Trained from birth/)).toBeInTheDocument();
  });

  it("hides the character-options section when the playbook has no structured picks", () => {
    render(<HunterCard hunter={makeHunter({ playbook: "Celebrity" })} onUpdate={vi.fn()} />);
    expect(screen.queryByText("Character Options")).not.toBeInTheDocument();
  });
});

function authAs(role: "player" | "keeper", email: string) {
  mockedUseAuth.mockReturnValue({
    user: { email } as never,
    role,
    status: "authorized",
    error: "",
    signIn: vi.fn(),
    logout: vi.fn(),
  });
}

describe("HunterCard ownership permissions", () => {
  beforeEach(() => {
    mockedUseAuth.mockReset();
  });

  it("lets the keeper edit any hunter regardless of playerEmails", () => {
    authAs("keeper", "keeper@example.com");
    render(
      <HunterCard hunter={makeHunter({ playerEmails: ["someone-else@example.com"] })} onUpdate={vi.fn()} />
    );
    expect(screen.getByTitle("Edit hunter")).toBeInTheDocument();
    expect(screen.getByTestId("image-upload")).toBeInTheDocument();
    expect(screen.getByLabelText("Edit player notes")).toBeInTheDocument();
  });

  it("lets a player edit a hunter they're assigned to", () => {
    authAs("player", "steve@example.com");
    render(
      <HunterCard hunter={makeHunter({ playerEmails: ["steve@example.com"] })} onUpdate={vi.fn()} />
    );
    expect(screen.getByTitle("Edit hunter")).toBeInTheDocument();
    expect(screen.getByTestId("image-upload")).toBeInTheDocument();
    expect(screen.getByLabelText("Edit player notes")).toBeInTheDocument();
  });

  it("lets any of several co-assigned players edit the hunter", () => {
    authAs("player", "second@example.com");
    render(
      <HunterCard
        hunter={makeHunter({ playerEmails: ["first@example.com", "second@example.com", "third@example.com"] })}
        onUpdate={vi.fn()}
      />
    );
    expect(screen.getByTitle("Edit hunter")).toBeInTheDocument();
    expect(screen.getByTestId("image-upload")).toBeInTheDocument();
  });

  it("matches assigned emails case-insensitively", () => {
    authAs("player", "Steve@Example.com");
    render(
      <HunterCard hunter={makeHunter({ playerEmails: ["steve@example.com"] })} onUpdate={vi.fn()} />
    );
    expect(screen.getByTitle("Edit hunter")).toBeInTheDocument();
  });

  it("blocks a player from editing a hunter assigned to other people only", () => {
    authAs("player", "steve@example.com");
    render(
      <HunterCard hunter={makeHunter({ playerEmails: ["other@example.com"] })} onUpdate={vi.fn()} />
    );
    expect(screen.queryByTitle("Edit hunter")).not.toBeInTheDocument();
    expect(screen.queryByTestId("image-upload")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Edit player notes")).not.toBeInTheDocument();
  });

  it("blocks a player from editing an unassigned hunter", () => {
    authAs("player", "steve@example.com");
    render(<HunterCard hunter={makeHunter({ playerEmails: [] })} onUpdate={vi.fn()} />);
    expect(screen.queryByTitle("Edit hunter")).not.toBeInTheDocument();
    expect(screen.queryByTestId("image-upload")).not.toBeInTheDocument();
  });

  it("disables trackers for a player on a hunter that isn't theirs", () => {
    authAs("player", "steve@example.com");
    render(
      <HunterCard hunter={makeHunter({ playerEmails: ["other@example.com"], luck: 2 })} onUpdate={vi.fn()} />
    );
    const luckButtons = screen.getAllByRole("button").filter((b) => b.hasAttribute("disabled"));
    expect(luckButtons.length).toBeGreaterThan(0);
  });
});

describe("HunterCard dice, archive and errors", () => {
  beforeEach(() => {
    vi.mocked(updateDoc).mockReset();
    vi.mocked(updateDoc).mockResolvedValue(undefined);
  });

  it("opens the dice roller from a stat on your own hunter", () => {
    authAs("player", "steve@example.com");
    render(<HunterCard hunter={makeHunter({ playerEmails: ["steve@example.com"] })} onUpdate={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Roll cool" }));
    expect(screen.getByRole("dialog", { name: /cool/i })).toBeInTheDocument();
  });

  it("offers no stat rolls on someone else's hunter", () => {
    authAs("player", "steve@example.com");
    render(<HunterCard hunter={makeHunter()} onUpdate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Roll cool" })).not.toBeInTheDocument();
  });

  it("archives only after confirmation", async () => {
    authAs("keeper", "keeper@example.com");
    const onUpdate = vi.fn();
    render(<HunterCard hunter={makeHunter()} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: "Archive hunter" }));
    expect(updateDoc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ archived: true })));
  });

  it("does not let players archive", () => {
    authAs("player", "steve@example.com");
    render(<HunterCard hunter={makeHunter({ playerEmails: ["steve@example.com"] })} onUpdate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Archive hunter" })).not.toBeInTheDocument();
  });

  it("marks the box straight away, before the save finishes", () => {
    authAs("keeper", "keeper@example.com");
    vi.mocked(updateDoc).mockReturnValue(new Promise(() => {}));
    const onUpdate = vi.fn();
    render(<HunterCard hunter={makeHunter()} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: "Harm 1 of 7" }));
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ harm: 1 }));
  });

  it("puts the old value back when the save fails", async () => {
    authAs("keeper", "keeper@example.com");
    vi.mocked(updateDoc).mockRejectedValue(new Error("denied"));
    const onUpdate = vi.fn();
    render(<HunterCard hunter={makeHunter()} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: "Harm 1 of 7" }));
    await waitFor(() => expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ harm: 0 })));
  });

  it("shows the full error when marking a box fails", async () => {
    authAs("keeper", "keeper@example.com");
    vi.mocked(updateDoc).mockRejectedValue(new Error("missing or insufficient permissions"));
    render(<HunterCard hunter={makeHunter()} onUpdate={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Harm 1 of 7" }));
    await waitFor(() => expect(screen.getByText("missing or insufficient permissions")).toBeInTheDocument());
  });
});

describe("HunterCard condition badges", () => {
  beforeEach(() => authAs("keeper", "keeper@example.com"));

  const badges = (overrides: Partial<Hunter>) => {
    render(<HunterCard hunter={makeHunter(overrides)} onUpdate={vi.fn()} />);
    return ["Doomed", "Unstable", "Dead"].filter((name) => screen.queryByRole("img", { name }));
  };

  it.each([
    [{ luck: 6, harm: 3 }, []],
    [{ luck: 7 }, ["Doomed"]],
    [{ harm: 4 }, ["Unstable"]],
    [{ harm: 6 }, ["Unstable"]],
    [{ harm: 7 }, ["Dead"]],
    [{ luck: 7, harm: 5 }, ["Doomed", "Unstable"]],
    [{ luck: 7, harm: 7 }, ["Doomed", "Dead"]],
  ])("shows the right conditions for %o", (overrides, expected) => {
    expect(badges(overrides)).toEqual(expected);
  });

  it("does not offer a level up to a dead hunter", () => {
    badges({ harm: 7, experience: 5 });
    expect(screen.queryByText("LEVEL UP")).not.toBeInTheDocument();
  });
});

describe("HunterCard links", () => {
  it("opens each link in a new tab, for any viewer", () => {
    authAs("player", "steve@example.com");
    render(<HunterCard hunter={makeHunter({ links: [{ name: "Playlist", url: "https://example.com/p" }] })} onUpdate={vi.fn()} />);
    const link = screen.getByRole("link", { name: "Playlist" });
    expect(link).toHaveAttribute("href", "https://example.com/p");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});

describe("HunterCard level up", () => {
  beforeEach(() => {
    vi.mocked(updateDoc).mockReset();
    vi.mocked(updateDoc).mockResolvedValue(undefined);
    mockedUseAuth.mockReturnValue({
      user: { email: "steve@example.com" } as never,
      role: "player",
      status: "authorized",
      error: "",
      signIn: vi.fn(),
      logout: vi.fn(),
    });
  });

  it("offers no level up before 5 experience", () => {
    render(<HunterCard hunter={makeHunter({ playerEmails: ["steve@example.com"], experience: 4 })} onUpdate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /take an advance/i })).toBeNull();
  });

  it("asks first, then clears experience", async () => {
    const onUpdate = vi.fn();
    render(<HunterCard hunter={makeHunter({ playerEmails: ["steve@example.com"], experience: 5 })} onUpdate={onUpdate} />);
    fireEvent.click(screen.getByRole("button", { name: /take an advance/i }));
    expect(updateDoc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Level up" }));
    await waitFor(() => expect(updateDoc).toHaveBeenCalledWith(undefined, { experience: 0 }));
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ experience: 0 })));
  });

  it("is not offered to someone who can't edit the hunter", () => {
    render(<HunterCard hunter={makeHunter({ playerEmails: ["other@example.com"], experience: 5 })} onUpdate={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /take an advance/i })).toBeNull();
  });
});


describe("HunterCard keeper notes", () => {
  beforeEach(() => {
    vi.mocked(loadKeeperNotes).mockReset();
    vi.mocked(saveKeeperNotes).mockReset();
    vi.mocked(saveKeeperNotes).mockResolvedValue(undefined);
  });

  it("loads the keeper's notes from the private document, and never asks for them as a player", async () => {
    vi.mocked(loadKeeperNotes).mockResolvedValue("the cult meets at **midnight**");
    mockedUseAuth.mockReturnValue({
      user: { email: "k@example.com" } as never, role: "keeper", status: "authorized",
      error: "", signIn: vi.fn(), logout: vi.fn(),
    });
    const { unmount } = render(<HunterCard hunter={makeHunter()} onUpdate={vi.fn()} />);
    expect(await screen.findByText("midnight")).toBeInTheDocument();
    expect(loadKeeperNotes).toHaveBeenCalledWith(["hunters", "h1"]);
    unmount();

    vi.mocked(loadKeeperNotes).mockClear();
    mockedUseAuth.mockReturnValue({
      user: { email: "steve@example.com" } as never, role: "player", status: "authorized",
      error: "", signIn: vi.fn(), logout: vi.fn(),
    });
    render(<HunterCard hunter={makeHunter()} onUpdate={vi.fn()} />);
    expect(loadKeeperNotes).not.toHaveBeenCalled();
    expect(screen.queryByText("Keeper Only")).toBeNull();
  });

  it("saves edited keeper notes to the private document, not the hunter", async () => {
    vi.mocked(loadKeeperNotes).mockResolvedValue("old");
    vi.mocked(updateDoc).mockClear();
    mockedUseAuth.mockReturnValue({
      user: { email: "k@example.com" } as never, role: "keeper", status: "authorized",
      error: "", signIn: vi.fn(), logout: vi.fn(),
    });
    render(<HunterCard hunter={makeHunter()} onUpdate={vi.fn()} />);
    await screen.findByText("old");
    const edits = screen.getAllByRole("button", { name: "Edit" });
    fireEvent.click(edits[edits.length - 1]);
    fireEvent.click(screen.getByRole("tab", { name: "Markdown" }));
    fireEvent.change(screen.getByPlaceholderText(/private keeper notes/i), { target: { value: "new" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(saveKeeperNotes).toHaveBeenCalledWith(["hunters", "h1"], "new"));
    expect(updateDoc).not.toHaveBeenCalled();
  });
});

describe("HunterCard markdown display", () => {
  it("renders Markdown in the name, player, link names and notes", () => {
    mockedUseAuth.mockReturnValue({
      user: { email: "steve@example.com" } as never, role: "player", status: "authorized",
      error: "", signIn: vi.fn(), logout: vi.fn(),
    });
    render(
      <HunterCard
        hunter={makeHunter({
          name: "*Alma* **Reyes**",
          playedBy: "~~Steve~~ Stephen",
          notes: "Fears **fire**\n\n- carries salt",
          links: [{ name: "`Sheet`", url: "https://example.com" }],
        })}
        onUpdate={vi.fn()}
      />
    );
    expect(screen.getByRole("heading", { name: /Alma Reyes/ }).querySelector("em")?.textContent).toBe("Alma");
    expect(screen.getByText("Steve").tagName).toBe("DEL");
    expect(screen.getByText("fire").tagName).toBe("STRONG");
    expect(screen.getByText("carries salt")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sheet" }).querySelector("code")).not.toBeNull();
  });
});
