import { describe, it, expect, vi } from "vitest";
import { buildBackup } from "./backup";

vi.mock("./firebase", () => ({ db: {} }));
const data: Record<string, { id: string; [k: string]: unknown }[]> = {
  hunters: [{ id: "h1", name: "Alma" }],
  mysteries: [{ id: "m1", title: "The Well" }],
  "mysteries/m1/sessions": [{ id: "s1", sessionNumber: 1 }],
  playbookOptionOverrides: [],
  grants: [{ id: "a@x.com", role: "keeper" }],
};
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  collectionGroup: (_db: unknown, id: string) => ({ group: id }),
  getDocs: async (path: string | { group: string }) => {
    if (typeof path !== "string") {
      return { docs: [{ ref: { path: "mysteries/m1/sessions/s1/private/keeper" }, data: () => ({ text: "secret" }) }] };
    }
    if (!(path in data)) throw new Error(`unexpected ${path}`);
    return { docs: data[path].map(({ id, ...rest }) => ({ id, data: () => rest })) };
  },
}));

describe("buildBackup", () => {
  it("gathers hunters, grants and mysteries with their sessions nested", async () => {
    const b = await buildBackup(new Date("2026-12-15T00:00:00Z"));
    expect(b.exportedAt).toBe("2026-12-15T00:00:00.000Z");
    expect(b.hunters).toEqual([{ id: "h1", name: "Alma" }]);
    expect(b.mysteries).toEqual([{ id: "m1", title: "The Well", sessions: [{ id: "s1", sessionNumber: 1 }] }]);
    expect(b.grants).toHaveLength(1);
    expect(b.keeperNotes).toEqual([{ parent: "mysteries/m1/sessions/s1", text: "secret" }]);
  });
});
