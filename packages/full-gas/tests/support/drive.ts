import { buildTrack, createEvents, createRace, stepRace, type RaceState, type StepEvents, type TrackDef } from '../../src/sim/index.ts';

/** A huge open area, so handling can be tested without walls nearby. */
export const OPEN: TrackDef = {
  id: 'test-open',
  name: 'Open',
  version: 1,
  time: 'day',
  width: 4000,
  points: [
    [0, 0],
    [8000, 0],
    [14000, 0],
    [20000, 6000],
    [14000, 12000],
    [-6000, 12000],
    [-12000, 6000],
    [-6000, 0],
  ],
};

/** Runs `ticks` ticks with inputs from `inputFor`; returns the race and a copy of every tick's events. */
export function drive(
  inputFor: (tick: number) => number,
  ticks: number,
  def: TrackDef = OPEN,
): { race: RaceState; events: StepEvents[] } {
  const t = buildTrack(def);
  const race = createRace(t);
  const ev = createEvents();
  const events: StepEvents[] = [];
  for (let i = 0; i < ticks; i++) {
    stepRace(race, t, inputFor(i), ev);
    events.push({ ...ev });
  }
  return { race, events };
}
