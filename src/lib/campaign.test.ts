import { describe, it, expect, vi, beforeEach } from "vitest";
import { deleteMystery, deleteSession } from "./campaign";

const m = vi.hoisted(() => ({ deleteDoc: vi.fn(), getDocs: vi.fn(), del: vi.fn(), commit: vi.fn() }));
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  doc: (_db: unknown, ...p: string[]) => p.join("/"),
  deleteDoc: m.deleteDoc,
  getDocs: m.getDocs,
  writeBatch: () => ({ delete: m.del, commit: m.commit }),
}));

const deleted = () => m.del.mock.calls.map((c) => c[0]);

beforeEach(() => {
  vi.clearAllMocks();
  m.deleteDoc.mockResolvedValue(undefined);
  m.commit.mockResolvedValue(undefined);
});

describe("campaign deletes", () => {
  it("deletes a session together with its keeper notes", async () => {
    await deleteSession("m1", "s1");
    expect(deleted()).toEqual(["mysteries/m1/sessions/s1/private/keeper", "mysteries/m1/sessions/s1"]);
  });

  it("deletes every session and all keeper notes, then the mystery last", async () => {
    m.getDocs.mockResolvedValue({ docs: [{ id: "s1", ref: "mysteries/m1/sessions/s1" }] });
    await deleteMystery("m1");
    expect(deleted()).toEqual([
      "mysteries/m1/sessions/s1/private/keeper",
      "mysteries/m1/sessions/s1",
      "mysteries/m1/private/keeper",
    ]);
    expect(m.deleteDoc).toHaveBeenCalledWith("mysteries/m1");
    expect(m.commit.mock.invocationCallOrder.at(-1)).toBeLessThan(m.deleteDoc.mock.invocationCallOrder[0]);
  });

  it("keeps the mystery when deleting its sessions fails", async () => {
    m.getDocs.mockResolvedValue({ docs: [{ id: "s1", ref: "r1" }] });
    m.commit.mockRejectedValue(new Error("permission-denied"));
    await expect(deleteMystery("m1")).rejects.toThrow("permission-denied");
    expect(m.deleteDoc).not.toHaveBeenCalled();
  });
});
