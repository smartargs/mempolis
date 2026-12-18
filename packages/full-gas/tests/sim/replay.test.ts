import { describe, expect, it } from 'vitest';
import { NEON_DISTRICT, buildTrack, decodeInputs, encodeInputs, runReplay } from '../../src/sim/index.ts';
import { autopilotRun } from '../support/autopilot.ts';

const track = buildTrack(NEON_DISTRICT);

describe('Neon District', () => {
  it('replays recorded inputs to the identical result', () => {
    const { race, inputs } = autopilotRun(track);
    const bytes = encodeInputs(inputs);
    const replay = runReplay(track, decodeInputs(bytes));
    expect(replay.finishTicks).toBe(race.finishTicks);
    expect(replay.progress).toBe(race.progress);
    expect(replay.car).toEqual(race.car);
    console.log(`replay: ${inputs.length} ticks -> ${bytes.length} bytes RLE`);
  });
});

describe('input encoding', () => {
  it('round-trips arbitrary input streams', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const inputs: number[] = [];
    for (let i = 0; i < 5000; i++) inputs.push(rand() < 0.9 && i > 0 ? inputs[i - 1] : Math.floor(rand() * 4));
    expect(Array.from(decodeInputs(encodeInputs(inputs)))).toEqual(inputs);
  });
});
