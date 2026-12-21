import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import { RollFeed } from "./RollFeed";

let next: (snap: unknown) => void;
let fail: (err: Error) => void;
const store = vi.hoisted(() => ({ getDocs: vi.fn(), remove: vi.fn(), commit: vi.fn() }));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  getDocs: store.getDocs,
  writeBatch: () => ({ delete: store.remove, commit: store.commit }),
  query: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  where: vi.fn(),
  onSnapshot: (_q: unknown, onNext: typeof next, onError: typeof fail) => {
    next = onNext;
    fail = onError;
    return vi.fn();
  },
}));

const roll = {
  hunterName: "Alma", stat: "cool", dice: [4, 5], modifier: 1, total: 10,
  outcome: "success", rolledBy: "steve@example.com", rolledAt: 0,
};

describe("RollFeed", () => {
  beforeEach(() => store.getDocs.mockResolvedValue({ docs: [] }));

  it("shows a spinner, then live results", () => {
    render(<RollFeed />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => next({ docs: [{ id: "r1", data: () => roll }] }));
    expect(screen.getByText(/Alma/)).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  it("shows the full error when listening fails", () => {
    render(<RollFeed />);
    act(() => fail(new Error("rolls permission denied")));
    expect(screen.getByText("rolls permission denied")).toBeInTheDocument();
  });
});

describe("RollFeed for the Keeper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.getDocs.mockResolvedValue({
      docs: [{ id: "steve@example.com", data: () => ({ email: "steve@example.com", name: "Steve" }) }],
    });
  });

  it("shows who rolled by name and the outcome in words", async () => {
    render(<RollFeed />);
    act(() =>
      next({
        docs: [
          { id: "a", data: () => roll },
          { id: "b", data: () => ({ ...roll, total: 8, outcome: "mixed", rolledAt: 1 }) },
          { id: "c", data: () => ({ ...roll, total: 4, outcome: "miss", rolledAt: 2 }) },
        ],
      })
    );
    expect(await screen.findAllByText(/by Steve/)).toHaveLength(3);
    expect(screen.queryByText(/steve@example.com/)).toBeNull();
    expect(screen.getByText("Success")).toBeInTheDocument();
    expect(screen.getByText("Partial success")).toBeInTheDocument();
    expect(screen.getByText("Failure")).toBeInTheDocument();
  });

  it("shows the full error if the names cannot be loaded", async () => {
    store.getDocs.mockRejectedValue(new Error("grants denied"));
    render(<RollFeed />);
    expect(await screen.findByText("grants denied")).toBeInTheDocument();
  });
});

describe("RollFeed clearing", () => {
  const show = () => {
    render(<RollFeed />);
    act(() => next({ docs: [{ id: "r1", data: () => roll }] }));
  };

  beforeEach(() => {
    vi.clearAllMocks();
    store.getDocs.mockResolvedValue({ docs: Array.from({ length: 501 }, (_, i) => ({ ref: `rolls/${i}` })) });
    store.commit.mockResolvedValue(undefined);
  });

  it("deletes every roll, beyond what is shown, only after confirming", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Clear log" }));
    expect(store.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete all rolls" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(store.remove).toHaveBeenCalledTimes(501);
    expect(store.commit).toHaveBeenCalledTimes(2); // Firestore allows 500 writes per batch
  });

  it("keeps the dialog open with the full error if deleting fails", async () => {
    store.commit.mockRejectedValue(new Error("delete denied"));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Clear log" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete all rolls" }));
    expect(await screen.findByText("delete denied")).toBeInTheDocument();
  });

  it("has nothing to clear when the log is empty", () => {
    render(<RollFeed />);
    act(() => next({ docs: [] }));
    expect(screen.queryByRole("button", { name: "Clear log" })).toBeNull();
  });
});

describe("RollFeed for a player", () => {
  it("shows their own rolls newest first, with no clear button", () => {
    render(<RollFeed mine="steve@example.com" />);
    act(() =>
      next({
        docs: [
          { id: "old", data: () => ({ ...roll, total: 7, rolledAt: 1 }) },
          { id: "new", data: () => ({ ...roll, total: 12, rolledAt: 2 }) },
        ],
      })
    );
    expect(screen.getByRole("heading", { name: "My recent rolls" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.querySelector("span")?.textContent)).toEqual(["12", "7"]);
    expect(screen.queryByRole("button", { name: /clear log/i })).toBeNull();
  });
});
