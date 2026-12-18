import { describe, it, expect } from "vitest";
import { Vector3 } from "three";
import { simulateThrow, FACE_NORMALS, DIE_SIZE, STEPS_PER_SECOND } from "./diceSim";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const bounds = { halfWidth: 6, minZ: -4, maxZ: 2 };
const phone = { halfWidth: 2.2, minZ: -4, maxZ: 2 };

describe("simulateThrow", () => {
  it("lands flat, on the table, with the rolled values face up", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const table = seed % 2 ? bounds : phone;
      const values = [(seed % 6) + 1, ((seed * 5) % 6) + 1];
      const dice = simulateThrow(values, table, seeded(seed));
      dice.forEach((die, i) => {
        const end = die.frames[die.frames.length - 1];
        const up = FACE_NORMALS[values[i]].clone().applyQuaternion(die.correction).applyQuaternion(end.rotation);
        expect(up.dot(new Vector3(0, 1, 0))).toBeGreaterThan(0.98);
        expect(end.position.y).toBeCloseTo(DIE_SIZE / 2, 1);
        expect(Math.abs(end.position.x)).toBeLessThan(table.halfWidth);
        expect(end.position.z).toBeGreaterThan(table.minZ);
        expect(end.position.z).toBeLessThan(table.maxZ);
        expect(die.frames.length).toBeLessThan(STEPS_PER_SECOND * 6);
      });
    }
  });

  it("throws differently every time", () => {
    const a = simulateThrow([3, 4], bounds, seeded(1));
    const b = simulateThrow([3, 4], bounds, seeded(2));
    expect(a[0].frames[20].position.equals(b[0].frames[20].position)).toBe(false);
  });
});
