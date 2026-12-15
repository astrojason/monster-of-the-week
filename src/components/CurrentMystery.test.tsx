import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { CurrentMystery } from "./CurrentMystery";

const getDocs = vi.hoisted(() => vi.fn());
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  query: (path: string) => path,
  orderBy: vi.fn(),
  limit: vi.fn(),
  getDocs,
}));

const snap = (rows: { id: string; data: object }[]) => ({ docs: rows.map((r) => ({ id: r.id, data: () => r.data })) });

beforeEach(() => {
  getDocs.mockReset();
});

describe("CurrentMystery", () => {
  it("links the newest active mystery and its latest session, skipping completed ones", async () => {
    getDocs.mockImplementation(async (path: string) =>
      path === "mysteries"
        ? snap([
            { id: "done", data: { title: "Finished", status: "completed" } },
            { id: "m2", data: { title: "The Well", status: "active" } },
          ])
        : snap([{ id: "s3", data: { sessionNumber: 3, date: "2026-12-06" } }])
    );
    render(<CurrentMystery />);
    expect((await screen.findByRole("link", { name: "The Well" })).getAttribute("href")).toBe("/mysteries/m2");
    expect(screen.getByRole("link", { name: /Session 3 \(2026-12-06\)/ }).getAttribute("href")).toBe(
      "/mysteries/m2/sessions/s3"
    );
    expect(screen.queryByText("Finished")).toBeNull();
  });

  it("shows nothing when no mystery is active", async () => {
    getDocs.mockResolvedValue(snap([{ id: "done", data: { title: "Finished", status: "completed" } }]));
    render(<CurrentMystery />);
    await vi.waitFor(() => expect(screen.queryByLabelText("Current mystery")).toBeNull());
  });

  it("shows the full error when loading fails", async () => {
    getDocs.mockRejectedValue(new Error("permission-denied"));
    render(<CurrentMystery />);
    expect(await screen.findByText(/permission-denied/)).toBeTruthy();
  });
});
