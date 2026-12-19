import { describe, expect, it } from 'vitest';
import { authorLap, encodeInputs, layoutIssue, layoutOf, parseDraft, playable, publication, rulesKey, sketch, validateTrack, type Draft } from '../src/index.ts';
import { autopilotRun } from './support/autopilot.ts';

const draft: Draft = {
  name: 'Slipstream', time: 'night',
  points: [[7,5],[14,5],[21,5],[25,7],[26,11],[23,14],[16,14],[9,14],[5,11],[4,8]],
};
const track = playable(draft);
const { race, inputs } = autopilotRun(track);
const run = { finishTicks: race.finishTicks, inputs: btoa(String.fromCharCode(...encodeInputs(inputs))) };
const claim = { draft, rules: rulesKey(track), run };

describe('custom circuit publication', () => {
  it('uses the same line twice and reproduces the lap from the stored record', () => {
    expect(track.xs.at(-1)).toBe(track.xs[0]);
    expect(track.ys.at(-1)).toBe(track.ys[0]);
    expect(race.finished).toBe(true);
    const data = publication(claim);
    expect(publication(JSON.parse(data.record))).toEqual(data);
    expect(publication({ ...claim, extra: true })).toEqual(data);
  });

  it('keeps the replay and token id across renames, changed lighting and translation', () => {
    const moved: Draft = { name: 'Daybreak', time: 'day', points: draft.points.map(([x, y]) => [x + 1, y + 1]) };
    expect(layoutOf(moved)).toBe(layoutOf(draft));
    expect(publication({ ...claim, draft: moved }).run).toEqual(run);
    expect(publication({ ...claim, draft: moved }).record).not.toBe(publication(claim).record);
  });

  it('preserves accented letters and publishes a normalized name without changing the saved lap', () => {
    const data = publication({ ...claim, draft: { ...draft, name: '  Zu\u0308rich  Nord-7 ' } });
    expect(data.name).toBe('Zürich Nord-7');
    expect(data.run).toEqual(run);
    expect(publication(JSON.parse(data.record))).toEqual(data);
  });

  it.each(['---', ' ', 'Lap.1', 'A/B', '<track>', 'A&B', 'Loop🏁', 'A\u200bB', 'A\u3164B', 'X\u202eY', 'A\u00a0B', 'A\uFEFF'])(
    'blocks unsupported characters and empty names in %j', name => {
      const bad = { ...draft, name };
      expect(() => playable(bad)).toThrow();
      expect(() => publication({ ...claim, draft: bad })).toThrow();
    },
  );

  it('accepts a straight with an extra anchor without a warning', () => {
    const oval = structuredClone(draft);
    oval.points.splice(2, 0, [20, 5]);
    expect(autopilotRun(playable(oval)).race.finished).toBe(true);
    expect(layoutIssue(playable(oval))).toBeNull();
  });

  it.each(['city', 'dirt'] as const)('accepts a verified lap around four tight bends on %s', surface => {
    const sharp: Draft = { ...draft, surface, points: [[6,4],[25,14],[6,14],[25,4]] };
    const track = playable(sharp);
    const issue = layoutIssue(track);
    expect(issue?.kind).toBe('corner');
    if (issue?.kind === 'corner') expect(issue.otherBends).toHaveLength(3);
    expect(validateTrack(track)).toEqual([]);
    const { race, inputs } = autopilotRun(track);
    expect(race.finished).toBe(true);
    const rules = rulesKey(track);
    const run = { finishTicks: race.finishTicks, inputs: btoa(String.fromCharCode(...encodeInputs(inputs))) };
    const data = publication({ draft: sharp, rules, run });
    expect(data.draft.points).toEqual(sharp.points);
    expect(publication(JSON.parse(data.record))).toEqual(data);
    expect(() => publication({ draft: sharp, rules })).toThrow('Invalid lap');
    expect(() => publication({ draft: sharp, rules, run: { ...run, finishTicks: 1 } })).toThrow();
  });

  it('allows nearby stretches with distinct edges and prioritizes actual overlaps over corner warnings', () => {
    const narrow = playable({ ...draft, points: [[3,2],[20,2],[20,3],[3,3]] });
    expect(validateTrack(narrow)).toEqual([]);
    expect(validateTrack(narrow, 40)).toHaveLength(1);
    const overlap: Draft = { ...draft, points: [[2,7],[30,11],[2,11],[30,7]] };
    expect(layoutIssue(sketch(overlap))?.kind).toBe('gap');
    expect(() => playable(overlap)).toThrow('Separate the roads');
    expect(() => playable({ ...draft, points: [[2,3],[2.5,3],[10,10],[3,12]] })).toThrow('one grid space');
  });

  it('preserves city drafts and separates dirt times, replays and publication IDs', () => {
    const city = { ...draft, surface: 'city' } as const;
    const dirt = { ...draft, surface: 'dirt' } as const;
    expect(parseDraft(draft)).toEqual(city);
    expect(layoutOf(city)).toEqual(layoutOf(draft));
    expect(layoutOf(city)).not.toEqual(layoutOf(dirt));
    expect(() => parseDraft({ ...draft, surface: 'sand' })).toThrow();
    expect(() => publication({ ...claim, draft: dirt })).toThrow('current rules');
    const offroad = playable(dirt);
    const lap = autopilotRun(offroad);
    expect(lap.race.finished).toBe(true);
    expect(lap.race.finishTicks).not.toEqual(race.finishTicks);
    const dirtRun = { finishTicks: lap.race.finishTicks, inputs: btoa(String.fromCharCode(...encodeInputs(lap.inputs))) };
    const published = publication({ draft: dirt, rules: rulesKey(offroad), run: dirtRun });
    expect(publication(JSON.parse(published.record))).toEqual(published);
  });

  it('requires a new run for a changed layout or rules key', () => {
    const edited = structuredClone(draft);
    edited.points[2][1]++;
    expect(layoutOf(edited)).not.toBe(layoutOf(draft));
    expect(() => publication({ ...claim, draft: edited })).toThrow();
    expect(() => publication({ ...claim, rules: 'other' })).toThrow();
    expect(() => authorLap(track, { ...run, finishTicks: run.finishTicks - 1 })).toThrow();
    expect(() => authorLap(track, { ...run, inputs: '////'.repeat(500) })).toThrow();
  });

  it('rejects duplicate anchors, out-of-bounds and oversized drafts', () => {
    expect(() => playable({ ...draft, points: [[3,3],[3,3],[12,12],[20,3]] })).toThrow();
    expect(() => parseDraft({ ...draft, points: [...draft.points, draft.points[0]] })).toThrow();
    expect(() => parseDraft({ ...draft, points: [[-1,2]] })).toThrow();
    expect(() => parseDraft({ ...draft, points: Array(97).fill([1,1]) })).toThrow();
    expect(() => parseDraft({ ...draft, name: 'X'.repeat(33) })).toThrow();
    expect(() => parseDraft({ ...draft, time: 'sunset' })).toThrow();
  });
});
