import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { DiceRoller } from "./DiceRoller";

describe("DiceRoller", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows rolling state, then the total including the modifier", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={2} onClose={vi.fn()} />);
    expect(screen.getByText("Rolling…")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByTestId("roll-total").textContent).toBe("10");
    expect(screen.getByText("4 + 4 + 2")).toBeInTheDocument();
  });
});

describe("DiceRoller recording", () => {
  it("records each roll once and shows a failure in full", async () => {
    const onRoll = vi.fn().mockRejectedValue(new Error("roll write denied"));
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={0} onRoll={onRoll} onClose={vi.fn()} />);
    expect(await screen.findByText("roll write denied")).toBeInTheDocument();
    expect(onRoll).toHaveBeenCalledTimes(1);
  });
});
