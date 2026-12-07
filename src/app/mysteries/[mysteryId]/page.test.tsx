import { describe, it, expect, vi, afterEach } from "vitest";
import { Suspense } from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import MysteryPage from "./page";

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ role: "keeper", status: "authorized" }) }));
vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn().mockResolvedValue({
    exists: () => true,
    id: "m1",
    data: () => ({ title: "The Well", description: "", status: "active", playerNotes: "", keeperNotes: "" }),
  }),
  getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  addDoc: vi.fn(),
  updateDoc: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
}));

afterEach(() => vi.useRealTimers());

describe("New Session", () => {
  it("defaults to the Pacific-time Sunday on or before today", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T20:00:00Z"));
    await act(async () => {
      render(
        <Suspense>
          <MysteryPage params={Promise.resolve({ mysteryId: "m1" })} />
        </Suspense>
      );
    });
    fireEvent.click(await screen.findByRole("button", { name: /new session/i }));
    expect(screen.getByDisplayValue("2026-12-06")).toBeTruthy();
  });
});
