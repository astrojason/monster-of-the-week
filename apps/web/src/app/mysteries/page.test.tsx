import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import MysteriesPage from "./page";

const m = vi.hoisted(() => ({
  set: vi.fn(),
  commit: vi.fn(),
  addDoc: vi.fn(),
  getDocs: vi.fn(),
  updateDoc: vi.fn(),
  count: vi.fn(),
  role: "keeper",
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ role: m.role, status: "authorized" }) }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...path: string[]) => path.join("/"),
  doc: (parent: unknown, ...path: string[]) =>
    typeof parent === "string" ? { id: "new-id", path: `${parent}/new-id` } : { id: path.at(-1), path: path.join("/") },
  writeBatch: () => ({ set: m.set, commit: m.commit }),
  addDoc: m.addDoc,
  getDocs: m.getDocs,
  getCountFromServer: m.count,
  updateDoc: m.updateDoc,
  orderBy: vi.fn(),
  query: vi.fn(),
}));

const existing = (createdAt: number) => ({
  docs: [{ id: "old", data: () => ({ title: "Old Case", description: "", status: "active", createdAt }) }],
});

beforeEach(() => {
  vi.clearAllMocks();
  m.role = "keeper";
  m.commit.mockResolvedValue(undefined);
  m.addDoc.mockResolvedValue({ id: "s1" });
  m.getDocs.mockResolvedValue({ docs: [] });
  m.count.mockResolvedValue({ data: () => ({ count: 0 }) });
});

describe("MysteriesPage sessions", () => {
  it("creates a mystery together with its first session", async () => {
    render(<MysteriesPage />);
    fireEvent.click(await screen.findByRole("button", { name: /new mystery/i }));
    fireEvent.change(screen.getByPlaceholderText("Mystery title"), { target: { value: "The Well" } });
    fireEvent.change(screen.getByLabelText("First session date"), { target: { value: "2026-11-29" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("1 session")).toBeTruthy();
    expect(m.commit).toHaveBeenCalledTimes(1);
    expect(m.set).toHaveBeenCalledTimes(2);
    expect(m.set.mock.calls[1][0].path).toBe("mysteries/new-id/sessions/new-id");
    expect(m.set.mock.calls[1][1]).toMatchObject({ sessionNumber: 1, date: "2026-11-29" });
  });

  it("shows the error and adds nothing when the save fails", async () => {
    m.commit.mockRejectedValue(new Error("permission-denied"));
    render(<MysteriesPage />);
    fireEvent.click(await screen.findByRole("button", { name: /new mystery/i }));
    fireEvent.change(screen.getByPlaceholderText("Mystery title"), { target: { value: "The Well" } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText(/permission-denied/)).toBeTruthy();
    expect(screen.queryByText("1 session")).toBeNull();
  });

  it("lets the keeper add Session 1 to a mystery that has none", async () => {
    m.getDocs.mockResolvedValue(existing(new Date(2026, 10, 4, 12).getTime()));
    render(<MysteriesPage />);
    fireEvent.click(await screen.findByRole("button", { name: /add session 1/i }));

    await waitFor(() => expect(screen.getByText("1 session")).toBeTruthy());
    expect(m.addDoc.mock.calls[0][0]).toBe("mysteries/old/sessions");
    expect(m.addDoc.mock.calls[0][1]).toMatchObject({ sessionNumber: 1, date: "2026-11-01" });
  });

  it("does not offer it to players", async () => {
    m.role = "player";
    m.getDocs.mockResolvedValue(existing(0));
    render(<MysteriesPage />);
    await screen.findByText("Old Case");
    expect(screen.queryByRole("button", { name: /add session 1/i })).toBeNull();
  });

  it("won't save an edited mystery with a blank title", async () => {
    m.getDocs.mockResolvedValue(existing(0));
    m.count.mockResolvedValue({ data: () => ({ count: 1 }) });
    render(<MysteriesPage />);
    await screen.findByText("Old Case");
    fireEvent.click(screen.getAllByRole("button").find((b) => b.querySelector("svg") && !b.textContent)!);
    fireEvent.change(screen.getByDisplayValue("Old Case"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(await screen.findByText("Title is required.")).toBeTruthy();
    expect(m.updateDoc).not.toHaveBeenCalled();
  });

  it("filters the list by status and says when a filter matches nothing", async () => {
    m.getDocs.mockResolvedValue({
      docs: [
        { id: "a", data: () => ({ title: "Open Case", description: "", status: "active", createdAt: 2 }) },
        { id: "b", data: () => ({ title: "Closed Case", description: "", status: "completed", createdAt: 1 }) },
      ],
    });
    m.count.mockResolvedValue({ data: () => ({ count: 1 }) });
    render(<MysteriesPage />);
    await screen.findByText("Open Case");
    expect(screen.getByText("Closed Case")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /^Completed \(1\)/ }));
    expect(screen.queryByText("Open Case")).toBeNull();
    expect(screen.getByText("Closed Case")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: /^Active \(1\)/ }));
    expect(screen.getByText("Open Case")).toBeTruthy();
    expect(screen.queryByText("Closed Case")).toBeNull();
  });

  it("edits a new mystery's description live and switches to the Markdown source", async () => {
    render(<MysteriesPage />);
    fireEvent.click(await screen.findByRole("button", { name: /new mystery/i }));
    // Multi-line fields start in the live editor, which formats as you go.
    expect(screen.getByRole("tab", { name: "Live" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "Markdown" }));
    fireEvent.change(screen.getByPlaceholderText("Brief description of the mystery"), {
      target: { value: "A **cursed** well" },
    });
    fireEvent.click(screen.getByRole("tab", { name: "Live" }));
    expect((await screen.findByText("cursed")).tagName).toBe("STRONG");
    expect(screen.queryByPlaceholderText("Brief description of the mystery")).toBeNull();
  });
});
