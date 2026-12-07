import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { RollFeed } from "./RollFeed";

let next: (snap: unknown) => void;
let fail: (err: Error) => void;

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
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
