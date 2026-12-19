import { createCar, resetEvents, stepCar, type CarState, type StepEvents } from '../physics/index.ts';
import type { Track } from '../track/index.ts';
import { segmentCrossing } from './crossing.ts';

/** Simulation ticks per second. */
export const TICK_RATE = 60;

/** Bump whenever handling or timing changes, so stored times from older rules are not compared. */
export const SIM_VERSION = 8;

/** One run on a track: the car, lap progress and the timing. */
export interface RaceState {
  /** Ticks simulated so far. */
  tick: number;
  car: CarState;
  /** Signed centreline distance from launch, continuous across the timing line. */
  progress: number;
  /** Current lap, starting at one and remaining on the last lap after the finish. */
  lap: number;
  finished: boolean;
  /** Finish time in ticks, including the fraction of the final tick. */
  finishTicks: number;
}

/** A new run with the car stationary on the start line. */
export function createRace(track: Track): RaceState {
  return {
    tick: 0,
    car: createCar(track.startX, track.startY, track.startHeading),
    progress: 0,
    lap: 1,
    finished: false,
    finishTicks: 0,
  };
}

function crossedFinish(race: RaceState, track: Track, ox: number, oy: number): number {
  const car = race.car;
  const line = track.finish;
  const mx = car.x - ox;
  const my = car.y - oy;
  if (mx * line.tx + my * line.ty <= 0) return -1;
  return segmentCrossing(ox, oy, car.x, car.y, line.ax, line.ay, line.bx, line.by);
}

/**
 * Advances the run by one tick with the given input bits and times the final forward crossing.
 * After the finish the car coasts and input is ignored. Resets and fills `ev`.
 */
export function stepRace(race: RaceState, track: Track, input: number, ev: StepEvents): void {
  resetEvents(ev);
  const ox = race.car.x;
  const oy = race.car.y;
  const s = stepCar(race.car, input, track, ev, race.finished, race.progress);
  race.tick++;
  if (race.finished) return;
  const turns = Math.round((race.progress - s) / track.length);
  race.progress = s + turns * track.length;
  const target = race.lap * track.length;
  if (race.progress < target - track.halfWidth) return;
  const t = crossedFinish(race, track, ox, oy);
  if (t < 0) return;
  if (race.lap < track.laps) {
    race.lap++;
    return;
  }
  race.finished = true;
  race.finishTicks = race.tick - 1 + t;
  race.progress = target;
  ev.finished = true;
}

/** Converts ticks to seconds. */
export function ticksToSeconds(ticks: number): number {
  return ticks / TICK_RATE;
}

/** Formats ticks as seconds with three decimals, e.g. `21.154`. */
export function formatTime(ticks: number): string {
  return ticksToSeconds(ticks).toFixed(3);
}
