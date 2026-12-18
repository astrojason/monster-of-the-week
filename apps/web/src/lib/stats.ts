/** Monster of the Week ratings run from -3 to +3. */
export const MIN_STAT = -3;
export const MAX_STAT = 3;

export function clampStat(value: number): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return 0;
  return Math.min(MAX_STAT, Math.max(MIN_STAT, n));
}
