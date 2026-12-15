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

beforeEach(() => {
  vi.clearAllMocks();
  m.deleteDoc.mockResolvedValue(undefined);
  m.commit.mockResolvedValue(undefined);
});

describe("campaign deletes", () => {
  it("deletes one session", async () => {
    await deleteSession("m1", "s1");
    expect(m.deleteDoc).toHaveBeenCalledWith("mysteries/m1/sessions/s1");
  });

  it("deletes every session, then the mystery", async () => {
    m.getDocs.mockResolvedValue({ docs: [{ ref: "r1" }, { ref: "r2" }] });
    await deleteMystery("m1");
    expect(m.del.mock.calls.map((c) => c[0])).toEqual(["r1", "r2"]);
    expect(m.commit).toHaveBeenCalledTimes(1);
    expect(m.deleteDoc).toHaveBeenCalledWith("mysteries/m1");
    expect(m.commit.mock.invocationCallOrder[0]).toBeLessThan(m.deleteDoc.mock.invocationCallOrder[0]);
  });

  it("keeps the mystery when deleting its sessions fails", async () => {
    m.getDocs.mockResolvedValue({ docs: [{ ref: "r1" }] });
    m.commit.mockRejectedValue(new Error("permission-denied"));
    await expect(deleteMystery("m1")).rejects.toThrow("permission-denied");
    expect(m.deleteDoc).not.toHaveBeenCalled();
  });
});
