import { describe, expect, it } from 'vitest';
import {
  closestPoint, createEvents, createRace, encodeInputs, layoutOf, parseDraft, playable, pointAt, publication,
  rulesKey, stepRace, type Anchor, type ClosestPoint, type Draft,
} from '../src/index.ts';
import { autopilotRun } from './support/autopilot.ts';

const eight: Draft = {
  name: 'Figure eight', time: 'day',
  points: [[7,4],[12,6],[20,14],[25,16],[29,13],[29,7],[25,4],[20,6],[12,14],[7,16],[3,13],[3,7]],
};
const projection = (): ClosestPoint => ({ x: 0, y: 0, d2: 0, seg: 0, s: 0 });

function denseCircuit(): Draft {
  const points: Anchor[] = [];
  for (let row = 0; row < 6; row++) {
    const y = 2 + row * 3;
    for (let col = 0; col < 12; col++) points.push([row % 2 ? 27 - col * 2 : 5 + col * 2, y]);
    if (row === 5) continue;
    const edge = row % 2 ? 3.5 : 28.5;
    points.push([edge, y + 0.5], [row % 2 ? 3 : 29, y + 1.5], [edge, y + 2.5]);
  }
  points.push([3,16.5],[1.5,15],[1,13],[1,11],[1,9],[1,7],[1,5],[1.5,3.5],[3,2.5]);
  return { name: 'Switchbacks', time: 'night', points };
}

function checkLap(draft: Draft): void {
  const track = playable(draft);
  const { race, inputs } = autopilotRun(track);
  expect(race.finished).toBe(true);
  const run = { finishTicks: race.finishTicks, inputs: btoa(String.fromCharCode(...encodeInputs(inputs))) };
  const data = publication({ draft, run, rules: rulesKey(track) });
  expect(publication(JSON.parse(data.record))).toEqual(data);
  expect(new TextEncoder().encode(data.layout).length).toBeLessThanOrEqual(512);
}

describe('junctions and extended circuits', () => {
  it('moves timing and progress together on a figure eight without moving any roads', () => {
    const original = playable(eight);
    for (const start of [150301, 492000, 997601]) {
      const draft = { ...eight, start };
      const track = playable(draft);
      expect(track.xs).toEqual(original.xs);
      expect(track.ys).toEqual(original.ys);
      expect(track.crossings).toHaveLength(2);
      for (const { at, other } of track.crossings) {
        const p = pointAt(track, at), q = pointAt(track, other);
        expect(p.x).toBeCloseTo(q.x, 6);
        expect(p.y).toBeCloseTo(q.y, 6);
        const near = closestPoint(track, q.x, q.y, projection(), at - 5);
        expect(near.s).toBeCloseTo(at, 6);
      }
      const car = createRace(track).car;
      expect(car.x).toEqual(track.startX);
      expect(car.y).toEqual(track.startY);
      checkLap(draft);
    }
    expect(layoutOf({ ...denseCircuit(), start: 999999, laps: 5, surface: 'dirt' }).length).toBeLessThanOrEqual(512);
  });

  it('preserves old layout IDs and rejects malformed positions', () => {
    expect(parseDraft({ ...eight, start: 0 })).toEqual(parseDraft(eight));
    expect(layoutOf({ ...eight, start: 0 })).toBe(layoutOf(eight));
    for (const start of [-1, 0.4, 1000000, null, '1', NaN]) {
      expect(() => parseDraft({ ...eight, start })).toThrow(/start/);
    }
  });

  it('keeps the active branch even when the other pass is physically closer', () => {
    const track = playable(eight);
    expect(track.crossings).toHaveLength(2);
    for (const { at, other } of track.crossings) {
      const wrong = pointAt(track, other + 40);
      const near = closestPoint(track, wrong.x, wrong.y, projection(), at - 5);
      expect(Math.abs(near.s - at)).toBeLessThan(12);
      expect(Math.abs(near.s - other)).toBeGreaterThan(track.def.width);
      const race = createRace(track);
      race.progress = at - 5;
      race.car.x = wrong.x;
      race.car.y = wrong.y;
      stepRace(race, track, 0, createEvents());
      expect(Math.abs(race.progress - at)).toBeLessThan(12);
      expect(race.finished).toBe(false);
    }
    checkLap(eight);
    checkLap({ ...eight, laps: 2 });
  });

  it('stays on course when the other passage crosses the starting stripe', () => {
    const draft: Draft = { ...eight, points: [[16,10],[21,15],[26,16],[29,13],[29,7],[26,4],[21,5],[11,15],[6,16],[3,13],[3,7],[6,4],[11,5]] };
    const track = playable(draft);
    expect(track.crossings).toHaveLength(2);
    expect(track.crossings[0].at).toBe(0);
    const race = createRace(track), events = createEvents();
    for (const input of autopilotRun(track).inputs) {
      const old = race.progress;
      stepRace(race, track, input, events);
      if (Math.abs(race.progress - old) >= track.def.width) throw new Error('Jumped between branches.');
    }
    expect(race.finished).toBe(true);
    checkLap(draft);
  });

  it('accepts 96 handles over 120 grid spaces, within both publishing limits', () => {
    const draft = denseCircuit();
    expect(draft.points).toHaveLength(96);
    expect(layoutOf({ ...draft, laps: 5, surface: 'dirt' }).length).toBeLessThanOrEqual(512);
    expect(playable(draft).length).toBeGreaterThan(120 * 200);
    checkLap(draft);
    expect(() => parseDraft({ ...draft, points: [...draft.points, [1,1]] })).toThrow();
    expect(() => parseDraft({ ...draft, points: [[1.25, 4]] })).toThrow();
  });

  it('keeps legacy IDs, distinguishes half steps and ignores translation in both formats', () => {
    const old: Draft = { ...eight, points: [[2,2],[8,2],[8,6],[2,6]] };
    expect(layoutOf(old)).toBe('[1,[[0,0],[6,0],[6,4],[0,4]]]');
    const edited: Draft = { ...old, points: [[2,2],[8.5,2],[8,6],[2,6]] };
    expect(layoutOf(edited)).not.toBe(layoutOf(old));
    for (const draft of [old, edited]) {
      const moved: Draft = { ...draft, points: draft.points.map(([x, y]) => [x + 0.5, y + 0.5]) };
      expect(layoutOf(moved)).toBe(layoutOf(draft));
    }
  });
});
