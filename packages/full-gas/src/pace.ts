import { MAX_RACE_TICKS, playable, type Publication } from './draft.ts';
import { referenceRun } from './reference-driver.ts';

const SLOWEST_SHARE = 1.6;
const FALLBACK_SPEED = 5;

/** The slowest author time, in ticks, that a circuit can be minted with: 1.6 times a simple reference driver. */
export function slowestAuthorTicks({ draft }: Pick<Publication, 'draft'>): number {
  const track = playable(draft);
  const { race } = referenceRun(track, MAX_RACE_TICKS);
  const limit = race.finished ? race.finishTicks * SLOWEST_SHARE : track.length * track.laps / FALLBACK_SPEED;
  return Math.min(limit, MAX_RACE_TICKS);
}

/** Why an author run is too slow to set the medal times of a new circuit, or null. Published circuits are not affected. */
export function paceIssue(publication: Pick<Publication, 'draft' | 'run'>): string | null {
  return publication.run.finishTicks > slowestAuthorTicks(publication) ? 'Drive a faster race. This time is too slow to set the medals.' : null;
}
