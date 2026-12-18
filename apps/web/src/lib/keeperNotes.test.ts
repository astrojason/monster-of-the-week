import { describe, it, expect, vi, beforeEach } from "vitest";
import { loadKeeperNotes, saveKeeperNotes } from "./keeperNotes";

const m = vi.hoisted(() => ({ getDoc: vi.fn(), setDoc: vi.fn() }));
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...p: string[]) => p.join("/"),
  getDoc: m.getDoc,
  setDoc: m.setDoc,
}));

beforeEach(() => vi.clearAllMocks());

describe("keeper notes", () => {
  it("reads the private document under the parent", async () => {
    m.getDoc.mockResolvedValue({ exists: () => true, data: () => ({ text: "the butler did it" }) });
    expect(await loadKeeperNotes(["mysteries", "m1", "sessions", "s1"])).toBe("the butler did it");
    expect(m.getDoc).toHaveBeenCalledWith("mysteries/m1/sessions/s1/private/keeper");
  });
  it("is empty when nothing has been written", async () => {
    m.getDoc.mockResolvedValue({ exists: () => false });
    expect(await loadKeeperNotes(["hunters", "h1"])).toBe("");
  });
  it("lets read errors through to the caller", async () => {
    m.getDoc.mockRejectedValue(new Error("permission-denied"));
    await expect(loadKeeperNotes(["hunters", "h1"])).rejects.toThrow("permission-denied");
  });
  it("writes the text to the private document", async () => {
    await saveKeeperNotes(["hunters", "h1"], "secret");
    expect(m.setDoc).toHaveBeenCalledWith("hunters/h1/private/keeper", { text: "secret" });
  });
});
