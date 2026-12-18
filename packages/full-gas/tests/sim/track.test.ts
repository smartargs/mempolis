import { describe, expect, it } from 'vitest';
import { NEON_DISTRICT, buildTrack, createEvents, createRace, pointAt, stepRace, validateTrack } from '../../src/sim/index.ts';

describe('circuits', () => {
  const track = buildTrack(NEON_DISTRICT);

  it('has a valid layout with a continuous start/finish straight', () => {
    expect(validateTrack(track)).toEqual([]);
    expect(pointAt(track, track.length)).toEqual(pointAt(track, 0));
    expect(pointAt(track, -20)).toEqual(pointAt(track, track.length - 20));
    expect(pointAt(track, track.length + 20)).toEqual(pointAt(track, 20));
    expect(track.xs.at(-1)).toBe(track.startX);
    expect(track.ys.at(-1)).toBe(track.startY);
    const finish = track.finish;
    expect((finish.ax + finish.bx) / 2).toBeCloseTo(track.startX);
    expect((finish.ay + finish.by) / 2).toBeCloseTo(track.startY);
  });

  it('does not finish on launch or by reversing and recrossing the line', () => {
    const race = createRace(track);
    const ev = createEvents();
    stepRace(race, track, 0, ev);
    expect(race.finished).toBe(false);
    race.car.vx = -2;
    stepRace(race, track, 0, ev);
    expect(race.progress).toBeLessThan(0);
    race.car.vx = 5;
    stepRace(race, track, 0, ev);
    expect(race.car.x).toBeGreaterThan(track.startX);
    expect(race.progress).toBeLessThan(5);
    expect(race.finished).toBe(false);
  });

  it('rejects degenerate circuits', () => {
    expect(() => buildTrack({ ...NEON_DISTRICT, points: [[0, 0], [100, 0]] })).toThrow(/three points/);
  });
});
