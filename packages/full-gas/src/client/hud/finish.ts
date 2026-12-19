import { challengeGap, type LapChallenge } from '../../challenge.ts';
import { formatSignedSeconds } from './dom.ts';

type FinishComparison = ReturnType<typeof formatSignedSeconds> & { reference: string };

/** Compare a challenge lap against the published ghost, with ties at displayed precision. */
export function challengeResult(ticks: number, target: LapChallenge): FinishComparison {
  const { text, trend } = formatSignedSeconds(challengeGap(ticks, target) / 1000);
  return { text: trend === 'even' ? 'Tied' : text + ' s', trend, reference: 'vs ' + target.driver };
}

/** Comparison with the best completed lap before this attempt. */
export function finishGap(ticks: number, previous: number | null): FinishComparison {
  if (previous === null) return { text: '', trend: 'even', reference: '' };
  return challengeResult(ticks, { driver: 'best', finishTicks: previous });
}

/** Verified recording active when the player crossed the line. */
export interface GhostBenchmark {
  finishTicks: number;
  kind: 'author' | 'best';
}

/** The player's gap to the selected ghost at the same precision as both displayed times. */
export function ghostGap(ticks: number, ghost: GhostBenchmark): FinishComparison {
  const driver = ghost.kind === 'author' ? 'author ghost' : 'your ghost';
  return challengeResult(ticks, { driver, finishTicks: ghost.finishTicks });
}
