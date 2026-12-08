import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Markdown } from "./Markdown";

describe("Markdown variants", () => {
  it("inline: keeps emphasis but adds no blocks, for chips and one-line previews", () => {
    const { container } = render(<Markdown inline text={"# **Silver** knife\n- spare"} />);
    expect(container.querySelector("strong")?.textContent).toBe("Silver");
    expect(container.querySelector("h1, ul, li, p, div")).toBeNull();
    expect(container.textContent).toContain("spare");
  });

  it("without links: shows the words only, for rows that are already links", () => {
    const { container } = render(<Markdown links={false} text="see [the map](https://example.com)" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.textContent).toContain("see the map");
  });
});
