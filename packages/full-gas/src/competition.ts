import { authorLap, playable, publication } from './draft.ts';
import { medalsFor } from './medals/index.ts';
import { isCopiedRun } from './similarity.ts';
import { buildTrack, CIRCUITS, decodeInputs, encodeInputs, formatTime, rulesKey } from './sim/index.ts';

const FIRST_MONDAY = Date.UTC(1970, 0, 5);
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Whole weeks since Monday 5 January 1970, using the same clock boundary as the leaderboard. */
export function competitionWeek(now = Date.now()): number {
  return Math.floor((now - FIRST_MONDAY) / WEEK_MS);
}

/** Exclusive end of a weekly event, at 00:00 UTC on the following Monday. */
export function competitionWeekEnd(week: number): number {
  return FIRST_MONDAY + (week + 1) * WEEK_MS;
}

const milliseconds = (ticks: number) => Math.round(Number(formatTime(ticks)) * 1000);
const ticksOf = (inputs: string) => decodeInputs(Uint8Array.from(atob(inputs), c => c.charCodeAt(0)));

function ownInputs(driver: string, author: string): Uint8Array {
  const inputs = ticksOf(driver);
  if (isCopiedRun(inputs, ticksOf(author))) {
    throw new Error('Drive a new race. The public author replay cannot be submitted, even with changes.');
  }
  return encodeInputs(inputs);
}

/** Check both laps against the same rules, then derive the times and canonical driver inputs for a weekly result. */
export function competitionLap(circuit: unknown, run: unknown) {
  const { layout, draft, record, run: author } = publication(circuit);
  const driver = authorLap(playable(draft), run);
  const inputs = ownInputs(driver.inputs, author.inputs);
  return { layout, record, inputs, target: milliseconds(author.finishTicks), lap: milliseconds(driver.finishTicks) };
}

/** Verify a record against a known built-in version or the original publication of a minted circuit. */
export function scoreLap(circuit: unknown, run: unknown) {
  if (typeof circuit !== 'string') return competitionLap(circuit, run);
  const known = CIRCUITS.find(({ def }) => def.id === circuit.split('@')[0]);
  if (!known) throw new Error('Unknown circuit.');
  const track = buildTrack(known.def);
  if (rulesKey(track) !== circuit) throw new Error('Race again under the current rules.');
  const driver = authorLap(track, run);
  const author = medalsFor(track)?.authorRun;
  const inputs = author ? ownInputs(driver.inputs, author.inputs) : encodeInputs(ticksOf(driver.inputs));
  return { layout: 'demo:' + circuit, record: '', inputs, target: 0, lap: milliseconds(driver.finishTicks) };
}
