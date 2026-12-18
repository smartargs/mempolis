/** A medal, from easiest to hardest. */
export type Medal = 'bronze' | 'silver' | 'gold';

/** Every medal, easiest first. */
export const MEDALS: readonly Medal[] = ['bronze', 'silver', 'gold'];

/** The time to beat for each medal, in ticks. A run earns a medal when it finishes at or under its time. */
export type MedalTimes = Readonly<Record<Medal, number>>;

/** Display name of a medal. */
export function medalName(medal: Medal): string {
  return medal.toUpperCase();
}

/** The hardest medal a finish time earns, or null. */
export function medalFor(finishTicks: number, times: MedalTimes): Medal | null {
  let earned: Medal | null = null;
  for (const medal of MEDALS) if (finishTicks <= times[medal]) earned = medal;
  return earned;
}

/** The next harder medal after `medal` (the first medal for null), or null after the hardest. */
export function nextMedal(medal: Medal | null): Medal | null {
  return MEDALS[medal === null ? 0 : MEDALS.indexOf(medal) + 1] ?? null;
}
