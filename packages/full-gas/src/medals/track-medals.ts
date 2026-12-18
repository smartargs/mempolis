import { rulesKey, type Track } from '../sim/index.ts';
import type { MedalTimes } from './medal.ts';
import { SAMPLE_MEDALS } from './tracks/samples.ts';
import { NEON_DISTRICT_MEDALS } from './tracks/neon-district.ts';

/** A recorded reference run by the track's author, raced as a ghost challenge separate from the medals. */
export interface AuthorRun {
  /** Finish time in ticks that `inputs` replays to exactly. */
  finishTicks: number;
  /** Base64 of the run-length encoded inputs. */
  inputs: string;
}

/** Medal times of one track plus its author run. */
export interface TrackMedals {
  times: MedalTimes;
  authorRun: AuthorRun;
}

/** Medal sets keyed by `<track id>@<track version>:sim<SIM_VERSION>`. Retune and re-key after handling changes. */
export const MEDAL_SETS: Readonly<Record<string, TrackMedals>> = {
  'neon-district@4:sim8': NEON_DISTRICT_MEDALS,
  ...SAMPLE_MEDALS,
};

/** Medals for a track under the current simulation rules, or null when none are set. */
export function medalsFor(track: Track): TrackMedals | null {
  return MEDAL_SETS[rulesKey(track)] ?? null;
}
