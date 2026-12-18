import { describe, expect, it, vi } from "vitest";
import type { Hunter } from "@/lib/types";
vi.mock("./ImageUpload", () => ({ ImageUpload: () => null }));

import { canEditHunter, hunterCardClass, hunterStatus } from "./HunterSections";

const hunter = (overrides: Partial<Hunter> = {}) =>
  ({ luck: 0, harm: 0, experience: 0, playerEmails: ["Me@Example.com"], ...overrides }) as Hunter;

describe("hunterStatus", () => {
  it("is doomed at 7 luck, unstable from 4 harm, dead at 7 harm, ready to level at 5 experience", () => {
    expect(hunterStatus(hunter({ luck: 7 })).isDoomed).toBe(true);
    expect(hunterStatus(hunter({ harm: 3 })).isUnstable).toBe(false);
    expect(hunterStatus(hunter({ harm: 4 })).isUnstable).toBe(true);
    expect(hunterStatus(hunter({ harm: 7 }))).toMatchObject({ isDead: true, isUnstable: false });
    expect(hunterStatus(hunter({ experience: 5 })).canLevelUp).toBe(true);
    expect(hunterStatus(hunter({ experience: 4 })).canLevelUp).toBe(false);
  });
});

describe("hunterCardClass", () => {
  it("lets dead win over doomed, and doomed over level up", () => {
    expect(hunterCardClass(hunter({ harm: 7, luck: 7 }))).toContain("border-border-light");
    expect(hunterCardClass(hunter({ luck: 7, experience: 5 }))).toContain("doomed-card");
    expect(hunterCardClass(hunter({ experience: 5 }))).toContain("levelup-card");
    expect(hunterCardClass(hunter())).toContain("hover:border-border-light");
  });
});

describe("canEditHunter", () => {
  it("lets keepers edit any hunter and players only their own, ignoring email case", () => {
    expect(canEditHunter(hunter(), "keeper", "k@example.com")).toBe(true);
    expect(canEditHunter(hunter(), "player", "me@example.com")).toBe(true);
    expect(canEditHunter(hunter(), "player", "other@example.com")).toBe(false);
    expect(canEditHunter(hunter(), "player", undefined)).toBe(false);
    expect(canEditHunter(hunter(), null, "me@example.com")).toBe(false);
  });
});
