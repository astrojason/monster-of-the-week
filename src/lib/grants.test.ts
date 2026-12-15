import { describe, it, expect } from "vitest";
import { cannotRemoveReason } from "./grants";
import type { Grant } from "./types";

const g = (email: string, role: Grant["role"]): Grant => ({ email, role, addedAt: 0, addedBy: "x" });

describe("cannotRemoveReason", () => {
  const grants = [g("k@x.com", "keeper"), g("k2@x.com", "keeper"), g("p@x.com", "player")];
  it("allows removing a player or another keeper", () => {
    expect(cannotRemoveReason(grants[2], grants, "k@x.com")).toBeNull();
    expect(cannotRemoveReason(grants[1], grants, "k@x.com")).toBeNull();
  });
  it("refuses your own grant, whatever the case", () => {
    expect(cannotRemoveReason(grants[0], grants, "K@X.com")).toMatch(/own access/);
  });
  it("refuses the last keeper", () => {
    const one = [g("k@x.com", "keeper"), g("p@x.com", "player")];
    expect(cannotRemoveReason(one[0], one, "p@x.com")).toMatch(/only Keeper/);
  });
});
