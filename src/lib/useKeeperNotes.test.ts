import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useKeeperNotes } from "./useKeeperNotes";
import { loadKeeperNotes } from "./keeperNotes";

vi.mock("./keeperNotes", () => ({ loadKeeperNotes: vi.fn() }));

beforeEach(() => {
  vi.mocked(loadKeeperNotes).mockReset();
});

describe("useKeeperNotes", () => {
  it("never loads for players", () => {
    const { result } = renderHook(() => useKeeperNotes(["hunters", "h1"], false));
    expect(loadKeeperNotes).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });

  it("is loading, then has the text", async () => {
    vi.mocked(loadKeeperNotes).mockResolvedValue("secret");
    const { result } = renderHook(() => useKeeperNotes(["hunters", "h1"], true));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.text).toBe("secret"));
    expect(result.current.loading).toBe(false);
    act(() => result.current.setText("changed"));
    expect(result.current.text).toBe("changed");
  });

  it("reports a failed load with the full message, so editing can be blocked", async () => {
    vi.mocked(loadKeeperNotes).mockRejectedValue(new Error("permission-denied"));
    const { result } = renderHook(() => useKeeperNotes(["hunters", "h1"], true));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.error).toBe("permission-denied");
    expect(result.current.loading).toBe(false);
  });

  it("starts over when it is pointed at another document", async () => {
    vi.mocked(loadKeeperNotes).mockImplementation(async (p) => p.join("/"));
    const { result, rerender } = renderHook(({ id }) => useKeeperNotes(["hunters", id], true), {
      initialProps: { id: "a" },
    });
    await waitFor(() => expect(result.current.text).toBe("hunters/a"));
    rerender({ id: "b" });
    expect(result.current.loading).toBe(true);
    expect(result.current.text).toBe("");
    await waitFor(() => expect(result.current.text).toBe("hunters/b"));
  });
});
