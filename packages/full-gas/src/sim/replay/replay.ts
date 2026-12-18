import { createEvents } from '../physics/index.ts';
import { createRace, stepRace, type RaceState } from '../race/index.ts';
import type { Track } from '../track/index.ts';

const RUN_BITS = 6;
const MAX_RUN = 1 << RUN_BITS;
const RUN_MASK = MAX_RUN - 1;
const INPUT_MASK = 3;

/**
 * Run-length encodes per-tick inputs: one byte per run, the input in the top
 * 2 bits and (run length - 1) in the low 6 bits.
 */
export function encodeInputs(inputs: ArrayLike<number>): Uint8Array {
  const out: number[] = [];
  let i = 0;
  while (i < inputs.length) {
    const value = inputs[i] & INPUT_MASK;
    let run = 1;
    while (i + run < inputs.length && (inputs[i + run] & INPUT_MASK) === value && run < MAX_RUN) run++;
    out.push((value << RUN_BITS) | (run - 1));
    i += run;
  }
  return Uint8Array.from(out);
}

/** Inverse of {@link encodeInputs}: one input per tick. */
export function decodeInputs(bytes: ArrayLike<number>): Uint8Array {
  let total = 0;
  for (let i = 0; i < bytes.length; i++) total += (bytes[i] & RUN_MASK) + 1;
  const out = new Uint8Array(total);
  let pos = 0;
  for (let i = 0; i < bytes.length; i++) {
    const value = bytes[i] >> RUN_BITS;
    const run = (bytes[i] & RUN_MASK) + 1;
    out.fill(value, pos, pos + run);
    pos += run;
  }
  return out;
}

/** Re-simulates a run from its per-tick inputs. Stops at the finish line. */
export function runReplay(track: Track, inputs: ArrayLike<number>): RaceState {
  const race = createRace(track);
  const ev = createEvents();
  for (let i = 0; i < inputs.length && !race.finished; i++) stepRace(race, track, inputs[i], ev);
  return race;
}
