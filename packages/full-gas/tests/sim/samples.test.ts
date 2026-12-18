import { describe, expect, it } from 'vitest';
import { SAMPLE_TRACKS, buildTrack, validateTrack } from '../../src/sim/index.ts';
import { autopilotRun } from '../support/autopilot.ts';

describe('hub sample tracks', () => {
  it.each(SAMPLE_TRACKS.map((t) => [t.def.name, t.def] as const))('%s has a valid layout', (_name, def) => {
    const track = buildTrack(def);
    expect(validateTrack(track)).toEqual([]);
    expect(track.xs.at(-1)).toBe(track.startX);
    expect(track.ys.at(-1)).toBe(track.startY);
    expect(autopilotRun(track).race.finished).toBe(true);
  });

  it('have distinct ids', () => {
    expect(new Set(SAMPLE_TRACKS.map((t) => t.def.id)).size).toBe(SAMPLE_TRACKS.length);
  });
});
