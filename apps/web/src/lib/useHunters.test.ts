import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useHunters } from "./useHunters";

let push: (snap: unknown) => void;
const unsubscribe = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());

vi.mock("./firebase", () => ({ db: {} }));
vi.mock("./toast", () => ({ showToast: toast }));
vi.mock("./playbookOptionsStore", () => ({ loadPlaybookOptionOverrides: vi.fn().mockResolvedValue({}) }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  query: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: (_q: unknown, next: typeof push) => {
    push = next;
    return unsubscribe;
  },
}));

const snap = (names: string[], opts: { pending?: boolean; modified?: string[] } = {}) => ({
  docs: names.map((name) => ({ id: name, data: () => ({ name }) })),
  metadata: { hasPendingWrites: !!opts.pending },
  docChanges: () => (opts.modified ?? []).map((name) => ({ type: "modified", doc: { data: () => ({ name }) } })),
});

beforeEach(() => vi.clearAllMocks());

describe("useHunters", () => {
  it("follows the hunters live, announcing other people's changes but not the first load or your own", () => {
    const { result, unmount } = renderHook(() => useHunters(true));
    act(() => push(snap(["Bea"], { modified: ["Bea"] })));
    expect(result.current.loading).toBe(false);
    expect(toast).not.toHaveBeenCalled();

    act(() => push(snap(["Bea", "Cal"], { pending: true, modified: ["Bea"] })));
    expect(toast).not.toHaveBeenCalled();

    act(() => push(snap(["Bea", "Cal"], { modified: ["Cal"] })));
    expect(result.current.hunters.map((h) => h.name)).toEqual(["Bea", "Cal"]);
    expect(toast).toHaveBeenCalledWith("Cal updated");

    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
