import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatsGrid } from "./HunterCardParts";
import { StatLegend } from "./StatIcon";

const stats = { charm: 1, cool: 0, sharp: -1, tough: 2, weird: 0 };

describe("stat icons", () => {
  it("shows an icon, not an abbreviation, for each stat on the card", () => {
    const { container } = render(<StatsGrid stats={stats} canRoll={false} onRoll={() => {}} />);
    expect(container.querySelectorAll("svg")).toHaveLength(5);
    expect(screen.queryByText(/^cha$/i)).toBeNull();
    expect(screen.getByTitle("Charm")).toBeInTheDocument();
    expect(screen.getByText("+2")).toBeInTheDocument();
  });

  it("keeps the roll buttons named by stat", () => {
    render(<StatsGrid stats={stats} canRoll onRoll={() => {}} />);
    expect(screen.getByRole("button", { name: "Roll cool" })).toBeInTheDocument();
  });

  it("lists every stat with its icon and full name", () => {
    const { container } = render(<StatLegend />);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Charm", "Cool", "Sharp", "Tough", "Weird"]);
    expect(container.querySelectorAll("svg")).toHaveLength(5);
  });
});
