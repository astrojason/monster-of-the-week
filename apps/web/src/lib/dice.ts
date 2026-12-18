export type RollOutcome = "success" | "mixed" | "miss";

export interface Roll {
  dice: [number, number];
  modifier: number;
  total: number;
  outcome: RollOutcome;
}

export const rollDie = (random: () => number = Math.random) => Math.floor(random() * 6) + 1;

/** A Monster of the Week move: 2d6 + rating. 10+ succeeds, 7-9 is mixed, 6 or less misses. */
export function rollMove(modifier: number, random: () => number = Math.random): Roll {
  const dice: [number, number] = [rollDie(random), rollDie(random)];
  const total = dice[0] + dice[1] + modifier;
  const outcome = total >= 10 ? "success" : total >= 7 ? "mixed" : "miss";
  return { dice, modifier, total, outcome };
}
