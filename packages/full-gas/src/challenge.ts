import { formatTime } from './sim/index.ts';

/** The published driver and their replay time, in ticks. */
export interface LapChallenge {
  driver: string;
  finishTicks: number;
}

const SLOT = 'fullgas:published-challenge';

/** Pass the confirmed driver to the race in this tab, bound to the exact circuit and replay. */
export function rememberChallenger(circuit: string, record: string, driver: string): void {
  try {
    sessionStorage.setItem(SLOT, JSON.stringify({ circuit, record, driver }));
  } catch {}
}

/** Pick up the driver's label only for a matching replay. The time comes from the replay itself. */
export function challengerFor(circuit: string, record: string): string | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SLOT) ?? 'null');
    if (saved?.circuit === circuit && saved.record === record && typeof saved.driver === 'string') return saved.driver;
  } catch {}
  return undefined;
}

/** Compare at the millisecond precision shown to both drivers. Negative means the new lap is faster. */
export function challengeGap(finishTicks: number, challenge: LapChallenge): number {
  const millis = (ticks: number) => Math.round(Number(formatTime(ticks)) * 1000);
  return millis(finishTicks) - millis(challenge.finishTicks);
}
