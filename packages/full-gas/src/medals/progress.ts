import { MEDALS, medalFor, nextMedal, type Medal, type MedalTimes } from './medal.ts';

/** The next medal to chase and its time, in ticks. */
export interface MedalTarget {
  medal: Medal;
  ticks: number;
}

/** What a finished run achieved, medal-wise. */
export interface FinishMedals {
  /** The hardest medal this run earned, or null. */
  medal: Medal | null;
  /** True when this run earned a harder medal than the personal best before it. */
  improved: boolean;
  /** The next harder medal than this run's and how far this run was from it, or null after the hardest. */
  next: (MedalTarget & { gapTicks: number }) | null;
}

/** The next medal to chase given the personal best, or null once every medal is earned. */
export function targetFor(bestTicks: number | null, times: MedalTimes): MedalTarget | null {
  const medal = nextMedal(bestTicks === null ? null : medalFor(bestTicks, times));
  return medal === null ? null : { medal, ticks: times[medal] };
}

/** Medal results of a finish, compared with the personal best before it. */
export function finishMedals(finishTicks: number, previousBestTicks: number | null, times: MedalTimes): FinishMedals {
  const medal = medalFor(finishTicks, times);
  const before = previousBestTicks === null ? null : medalFor(previousBestTicks, times);
  const nextUp = nextMedal(medal);
  return {
    medal,
    improved: medal !== null && rank(medal) > rank(before),
    next: nextUp === null ? null : { medal: nextUp, ticks: times[nextUp], gapTicks: finishTicks - times[nextUp] },
  };
}

function rank(medal: Medal | null): number {
  return medal === null ? -1 : MEDALS.indexOf(medal);
}
