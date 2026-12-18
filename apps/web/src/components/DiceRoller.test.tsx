import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { DiceRoller } from "./DiceRoller";
import type { DiceScene } from "./DiceScene";

// WebGL doesn't exist in jsdom; the physics is tested in lib/diceSim.test.ts.
let scene: Parameters<typeof DiceScene>[0];
vi.mock("./DiceScene", () => ({
  DiceScene: (props: Parameters<typeof DiceScene>[0]) => {
    scene = props;
    return null;
  },
}));
const settle = () => act(() => scene.onSettled());

describe("DiceRoller", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows rolling until the dice settle, then the total including the modifier", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={2} onClose={vi.fn()} />);
    expect(screen.getByText("Rolling…")).toBeInTheDocument();
    expect(scene.values).toEqual([4, 4]);
    settle();
    expect(screen.getByTestId("roll-total").textContent).toBe("10");
    expect(screen.getByText("4 + 4 + 2")).toBeInTheDocument();
  });

  it("still gives the result, with the full error, if the 3D dice fail", () => {
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={0} onClose={vi.fn()} />);
    act(() => scene.onError(new Error("Error creating WebGL context.")));
    expect(screen.getByText("Error creating WebGL context.")).toBeInTheDocument();
    expect(screen.getByTestId("roll-total")).toBeInTheDocument();
  });

  it("rolls over the page without covering it", () => {
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={0} onClose={vi.fn()} />);
    expect(screen.queryByTestId("dice-table")).toBeNull();
    const layer = screen.getByTestId("dice-layer");
    expect(layer.className).toContain("pointer-events-none");
    expect(layer.className).not.toMatch(/bg-black/);
  });

  it("clears the dice a few seconds after they settle, keeping the result", () => {
    vi.useFakeTimers();
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={0} onClose={vi.fn()} />);
    settle();
    expect(screen.getByTestId("dice-fade").className).toContain("opacity-100");
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.getByTestId("dice-fade").className).toContain("opacity-0");
    expect(screen.getByTestId("roll-total")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("closes an earlier roll when another one starts", () => {
    const first = vi.fn();
    const second = vi.fn();
    render(<DiceRoller hunterName="Alma" stat="cool" modifier={0} onClose={first} />);
    render(<DiceRoller hunterName="Bo" stat="tough" modifier={0} onClose={second} />);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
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
