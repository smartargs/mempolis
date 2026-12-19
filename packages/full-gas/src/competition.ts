import { authorLap, playable, publication } from './draft.ts';
import { medalsFor } from './medals/index.ts';
import { buildTrack, CIRCUITS, decodeInputs, encodeInputs, formatTime, rulesKey } from './sim/index.ts';

/** Whole weeks since Monday 5 January 1970, using the same clock boundary as the leaderboard. */
export function competitionWeek(now = Date.now()): number {
  return Math.floor((now - 345600000) / 604800000);
}

const milliseconds = (ticks: number) => Math.round(Number(formatTime(ticks)) * 1000);
const normalized = (inputs: string) => encodeInputs(decodeInputs(Uint8Array.from(atob(inputs), c => c.charCodeAt(0))));

/** Check both laps against the same rules, then derive the times and canonical driver inputs for a weekly result. */
export function competitionLap(circuit: unknown, run: unknown) {
  const { layout, draft, record, run: author } = publication(circuit);
  const driver = authorLap(playable(draft), run);
  const reference = normalized(author.inputs);
  const inputs = normalized(driver.inputs);
  if (inputs.length === reference.length && inputs.every((value, i) => value === reference[i])) {
    throw new Error('Drive a new race. The public author replay cannot be submitted.');
  }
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
  const inputs = normalized(driver.inputs);
  const author = medalsFor(track)?.authorRun;
  if (author) {
    const reference = normalized(author.inputs);
    if (reference.length === inputs.length && reference.every((n, i) => n === inputs[i])) {
      throw new Error('Drive a new race. The public author replay cannot be submitted.');
    }
  }
  return { layout: 'demo:' + circuit, record: '', inputs, target: 0, lap: milliseconds(driver.finishTicks) };
}
