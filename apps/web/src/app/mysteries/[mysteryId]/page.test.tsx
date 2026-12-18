import { describe, it, expect, vi, afterEach } from "vitest";
import { Suspense } from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import MysteryPage from "./page";
import { deleteMystery } from "@/lib/campaign";

vi.mock("@/lib/firebase", () => ({ db: {} }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/campaign", () => ({ deleteMystery: vi.fn().mockResolvedValue(undefined) }));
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

describe("Delete mystery", () => {
  it("names what is lost, deletes only after confirming, then leaves the page", async () => {
    await act(async () => {
      render(
        <Suspense>
          <MysteryPage params={Promise.resolve({ mysteryId: "m1" })} />
        </Suspense>
      );
    });
    fireEvent.click(await screen.findByRole("button", { name: "Delete mystery" }));
    expect(screen.getByText(/"The Well" and its 0 sessions/)).toBeTruthy();
    expect(deleteMystery).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Delete mystery" }).at(-1)!);
    await vi.waitFor(() => expect(deleteMystery).toHaveBeenCalledWith("m1"));
    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/mysteries"));
  });
});
