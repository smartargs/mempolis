import { describe, expect, it } from 'vitest';
import { NEON_DISTRICT, SIM_VERSION, buildTrack, rulesKey, ticksToSeconds } from '../../src/sim/index.ts';
import { autopilotRun } from '../support/autopilot.ts';

const track = buildTrack(NEON_DISTRICT);

describe('Neon District', () => {
  it('can be finished by the autopilot', () => {
    const { race } = autopilotRun(track);
    expect(race.finished).toBe(true);
    expect(race.progress).toBe(track.length);
    console.log(`autopilot finish: ${ticksToSeconds(race.finishTicks).toFixed(3)} s, track ${track.length.toFixed(0)} px`);
  });
});

describe('rules key', () => {
  it('ties a track version to the simulation rules', () => {
    expect(rulesKey(track)).toBe(`neon-district@${NEON_DISTRICT.version}:sim${SIM_VERSION}`);
  });
});
