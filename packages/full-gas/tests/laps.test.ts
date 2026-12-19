import { describe, expect, it } from 'vitest';
import {
  MAX_LAPS, authorLap, createEvents, createRace, encodeInputs, layoutOf, parseDraft, playable, publication,
  rulesKey, runReplay, stepRace, type Draft,
} from '../src/index.ts';
import { GhostRun } from '../src/client/ghost/index.ts';
import { autopilotRun } from './support/autopilot.ts';

const draft: Draft = {
  name: 'Slipstream', time: 'night',
  points: [[7,5],[14,5],[21,5],[25,7],[26,11],[23,14],[16,14],[9,14],[5,11],[4,8]],
};

function proof(draft: Draft) {
  const track = playable(draft);
  const { race, inputs } = autopilotRun(track);
  expect(race.finished).toBe(true);
  const run = { finishTicks: race.finishTicks, inputs: btoa(String.fromCharCode(...encodeInputs(inputs))) };
  return { draft, rules: rulesKey(track), run };
}

describe('race distance', () => {
  it('keeps the original one-lap record, token ID and personal best key byte for byte', () => {
    const old = proof(draft);
    const explicit = { ...draft, laps: 1 };
    const original = publication(old);
    expect(JSON.parse(original.record).draft).not.toHaveProperty('laps');
    expect(publication({ ...old, draft: explicit })).toEqual(original);
    expect(playable(draft).laps).toBe(1);
    expect(rulesKey(playable(explicit))).toBe(old.rules);
    expect(layoutOf(explicit)).toBe(layoutOf(draft));
  });

  it.each([0, -1, 1.1, MAX_LAPS + 1, NaN, Infinity, '2', true, null])('rejects invalid counts %j', laps => {
    expect(() => parseDraft({ ...draft, laps })).toThrow('Invalid lap count');
  });

  it('counts forward crossings once and uses a continuous clock from the standing start', () => {
    const track = playable({ ...draft, laps: 3 });
    const first = autopilotRun(playable(draft));
    const { race, inputs } = autopilotRun(track);
    const afterOne = runReplay(track, first.inputs);
    expect(afterOne.lap).toBe(2);
    expect(afterOne.finished).toBe(false);
    expect(afterOne.finishTicks).toBe(0);
    expect(afterOne.tick).toBe(first.race.tick);
    expect(afterOne.car).toEqual(first.race.car);
    expect(afterOne.progress).toBeCloseTo(track.length, -2);
    const live = createRace(track), events = createEvents();
    const seen = [live.lap];
    let finishes = 0;
    for (const input of inputs) {
      stepRace(live, track, input, events);
      if (live.lap !== seen.at(-1)) seen.push(live.lap);
      if (events.finished) finishes++;
    }
    expect(seen).toEqual([1, 2, 3]);
    expect(finishes).toBe(1);
    expect(live.finished).toBe(true);
    expect(live.progress).toBe(3 * track.length);
    expect(live.finishTicks).toBe(race.finishTicks);
    expect(live.finishTicks).toBeGreaterThan(inputs.length - 1);
    expect(createRace(track).lap).toBe(1);
    expect(GhostRun.fromRecording(track, Uint8Array.from(first.inputs), first.race.finishTicks)).toBeNull();
    expect(GhostRun.fromRecording(track, Uint8Array.from(inputs), race.finishTicks)).not.toBeNull();
  });

  it('does not award another lap for backing up over the line and crossing again', () => {
    const track = playable({ ...draft, laps: 2 });
    const race = runReplay(track, autopilotRun(playable(draft)).inputs);
    const { tx, ty } = track.finish;
    const events = createEvents();
    for (const direction of [-1, 1]) {
      Object.assign(race.car, {
        x: track.startX - tx * direction, y: track.startY - ty * direction,
        vx: tx * direction * 6, vy: ty * direction * 6,
      });
      stepRace(race, track, 0, events);
      expect((race.car.x - track.startX) * tx * direction + (race.car.y - track.startY) * ty * direction).toBeGreaterThan(0);
      expect(race.lap).toBe(2);
      expect(events.finished).toBe(false);
      expect(race.finished).toBe(false);
    }
  });

  it.each(['city', 'dirt'] as const)('binds the whole %s race to its lap count', surface => {
    const one = proof({ ...draft, surface });
    const all = proof({ ...draft, surface, laps: MAX_LAPS });
    expect(all.rules).not.toBe(one.rules);
    expect(layoutOf(all.draft)).not.toBe(layoutOf(one.draft));
    expect(() => authorLap(playable(all.draft), one.run)).toThrow();
    expect(() => authorLap(playable(one.draft), all.run)).toThrow();
    const data = publication(all);
    expect(publication(JSON.parse(data.record))).toEqual(data);
    expect(data.draft.laps).toBe(MAX_LAPS);
  });
});
