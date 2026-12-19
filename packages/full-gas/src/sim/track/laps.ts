/** Highest lap count offered by the track builder. */
export const MAX_LAPS = 5;

/** Validate race distance. Tracks created before lap selection have one lap. */
export function lapCount(value: number = 1): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_LAPS) throw new Error('Invalid lap count.');
  return value;
}
