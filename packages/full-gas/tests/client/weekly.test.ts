import { afterEach, expect, it, vi } from 'vitest';
import { competitionWeek, playable, rulesKey } from '../../src/index.ts';
import { PersonalBest } from '../../src/client/app/personal-best.ts';
import { loadBest } from '../../src/client/storage/index.ts';

const track = playable({
  name: 'Weekly', time: 'night',
  points: [[7,5],[14,5],[21,5],[25,7],[26,11],[23,14],[16,14],[9,14],[5,11],[4,8]],
});
const monday = Date.parse('2026-03-30T00:00:00Z');

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('rolls over at Monday 00:00 UTC even across daylight saving changes', () => {
  expect(competitionWeek(Date.UTC(1970, 0, 5))).toBe(0);
  expect(competitionWeek(monday - 1)).toBe(competitionWeek(monday) - 1);
  expect(competitionWeek(monday + 604799999)).toBe(competitionWeek(monday));
});

it('a slower first lap in a new week can enter without overwriting the lifetime personal best', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: values.get.bind(values), setItem: values.set.bind(values) });
  vi.useFakeTimers();
  vi.setSystemTime(monday - 1);
  const best = new PersonalBest(track, true);
  best.record(1000, [0]);
  best.record(1100, [1]);
  const weekly = () => loadBest('weekly:' + rulesKey(track))?.finishTicks;
  expect(weekly()).toBe(1000);
  vi.setSystemTime(monday);
  best.record(1300, [2]);
  expect(weekly()).toBe(1300);
  best.record(1200, [0]);
  expect(weekly()).toBe(1200);
  expect(new PersonalBest(track).finishTicks).toBe(1000);
  new PersonalBest(track).record(900, [1]);
  expect(weekly()).toBe(1200);
});

it('keeps test drives out of the published scoreboard when the creator races their own track', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: values.get.bind(values), setItem: values.set.bind(values) });
  new PersonalBest(track).record(800, [0]);
  const published = new PersonalBest(track, false, 'published');
  expect(published.finishTicks).toBeNull();
  expect(published.record(1100, [1]).isBest).toBe(true);
  const featured = new PersonalBest(track, true, 'published');
  expect(featured.finishTicks).toBe(1100);
  featured.record(1200, [2]);
  expect(loadBest('weekly:' + rulesKey(track))?.finishTicks).toBe(1200);
  featured.record(900, [1]);
  expect(new PersonalBest(track, false, 'published').finishTicks).toBe(900);
  expect(new PersonalBest(track).finishTicks).toBe(800);
});
