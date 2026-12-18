import { Body, Box, ContactMaterial, Material, Plane, Vec3, World } from "cannon-es";
import { Quaternion, Vector3 } from "three";

export const DIE_SIZE = 1.3;
export const STEPS_PER_SECOND = 60;
const MAX_STEPS = STEPS_PER_SECOND * 6;
const ATTEMPTS = 30;
const UP = new Vector3(0, 1, 0);

/** Outward direction of each value on an unturned die (opposite faces add to 7). */
export const FACE_NORMALS: Record<number, Vector3> = {
  1: new Vector3(0, 0, 1),
  2: new Vector3(0, 1, 0),
  3: new Vector3(1, 0, 0),
  4: new Vector3(-1, 0, 0),
  5: new Vector3(0, -1, 0),
  6: new Vector3(0, 0, -1),
};

/** The part of the floor (y = 0) the dice may use. */
export interface Table {
  halfWidth: number;
  minZ: number;
  maxZ: number;
}

export interface SimulatedDie {
  frames: { position: Vector3; rotation: Quaternion }[];
  /** Turns the pips on the cube so the rolled value is the face that lands up. */
  correction: Quaternion;
}

function attempt(count: number, table: Table, random: () => number) {
  const between = (min: number, max: number) => min + random() * (max - min);
  const world = new World({ gravity: new Vec3(0, -40, 0), allowSleep: true });
  const material = new Material("dice");
  world.addContactMaterial(new ContactMaterial(material, material, { friction: 0.25, restitution: 0.4 }));

  const wall = (position: Vec3, axis: Vec3, angle: number) => {
    const body = new Body({ mass: 0, shape: new Plane(), material, position });
    body.quaternion.setFromAxisAngle(axis, angle);
    world.addBody(body);
  };
  const x = new Vec3(1, 0, 0);
  const y = new Vec3(0, 1, 0);
  wall(new Vec3(0, 0, 0), x, -Math.PI / 2); // floor
  wall(new Vec3(-table.halfWidth, 0, 0), y, Math.PI / 2);
  wall(new Vec3(table.halfWidth, 0, 0), y, -Math.PI / 2);
  wall(new Vec3(0, 0, table.minZ), y, 0);
  wall(new Vec3(0, 0, table.maxZ), y, Math.PI);

  const half = DIE_SIZE / 2;
  const depth = table.maxZ - table.minZ;
  const bodies = Array.from({ length: count }, (_, i) => {
    const body = new Body({
      mass: 1,
      shape: new Box(new Vec3(half, half, half)),
      material,
      // Thrown from the right, apart enough not to start inside each other.
      position: new Vec3(
        table.halfWidth - DIE_SIZE,
        between(3, 4) + i * DIE_SIZE * 1.8,
        table.minZ + depth * between(0.35, 0.65),
      ),
      velocity: new Vec3(-between(1, 1.8) * table.halfWidth, between(-1, 3), between(-4, 4)),
      angularVelocity: new Vec3(between(-18, 18), between(-18, 18), between(-18, 18)),
      sleepSpeedLimit: 0.15,
      sleepTimeLimit: 0.2,
      linearDamping: 0.05,
      angularDamping: 0.05,
    });
    body.quaternion.setFromEuler(between(0, 6.3), between(0, 6.3), between(0, 6.3));
    world.addBody(body);
    return body;
  });

  const frames: SimulatedDie["frames"][] = bodies.map(() => []);
  for (let step = 0; step < MAX_STEPS; step++) {
    world.step(1 / STEPS_PER_SECOND);
    bodies.forEach(({ position: p, quaternion: q }, i) => {
      frames[i].push({ position: new Vector3(p.x, p.y, p.z), rotation: new Quaternion(q.x, q.y, q.z, q.w) });
    });
    if (bodies.every((b) => b.sleepState === Body.SLEEPING)) return frames;
  }
  return null;
}

/** The die's own axis that ended up pointing up, or null if it is leaning on something. */
function topAxis(rotation: Quaternion): Vector3 | null {
  return (
    Object.values(FACE_NORMALS).find((n) => n.clone().applyQuaternion(rotation).dot(UP) > 0.99) ?? null
  );
}

/**
 * Runs the physics for a throw ahead of time. The values are already rolled, so only the pips are
 * turned to match; a throw that leaves a die cocked, stacked or still moving is thrown again.
 */
export function simulateThrow(values: number[], table: Table, random: () => number = Math.random): SimulatedDie[] {
  for (let i = 0; i < ATTEMPTS; i++) {
    const frames = attempt(values.length, table, random);
    if (!frames) continue;
    const ends = frames.map((f) => f[f.length - 1]);
    const tops = ends.map((end) => topAxis(end.rotation));
    const onFloor = ends.every((end) => Math.abs(end.position.y - DIE_SIZE / 2) < 0.04);
    if (!onFloor || tops.some((t) => !t)) continue;
    return frames.map((f, die) => ({
      frames: f,
      correction: new Quaternion().setFromUnitVectors(FACE_NORMALS[values[die]], tops[die]!),
    }));
  }
  throw new Error(`The dice would not settle after ${ATTEMPTS} throws.`);
}
