import { challengeGap, type LapChallenge } from '../../challenge.ts';
import { TICK_RATE } from '../../sim/index.ts';
import { formatSignedSeconds } from './dom.ts';

/** Comparison with the best completed lap before this attempt. */
export function finishGap(ticks: number, previous: number | null): { text: string; trend: 'better' | 'worse' | 'even' } {
  if (previous === null) return { text: '', trend: 'even' };
  const { text, trend } = formatSignedSeconds((ticks - previous) / TICK_RATE);
  return { trend, text: trend === 'even' ? 'Matched best' : text + ' s vs best' };
}

/** Compare a challenge lap against the published ghost, with ties at displayed precision. */
export function challengeResult(ticks: number, challenge: LapChallenge): ReturnType<typeof finishGap> {
  const ms = challengeGap(ticks, challenge);
  const seconds = (Math.abs(ms) / 1000).toFixed(3) + ' s';
  if (!ms) return { text: 'Tied with ' + challenge.driver, trend: 'even' };
  return ms < 0
    ? { text: `You beat ${challenge.driver} by ${seconds}`, trend: 'better' }
    : { text: `${seconds} behind ${challenge.driver}`, trend: 'worse' };
}
