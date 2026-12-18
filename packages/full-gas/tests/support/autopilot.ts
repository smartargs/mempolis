import {
  INPUT_BRAKE,
  INPUT_LEFT,
  INPUT_RIGHT,
  closestPoint,
  cosA,
  createEvents,
  createRace,
  pointAt,
  sinA,
  stepRace,
  type ClosestPoint,
  type RaceState,
  type Track,
} from '../../src/sim/index.ts';

const cp: ClosestPoint = { x: 0, y: 0, d2: 0, seg: 0, s: 0 };
const MAX_TICKS = 60 * 120;

/** Crude pure-pursuit driver for tests: proves the course can be finished with the real controls. */
export function autopilotInput(track: Track, race: RaceState, brakeAngle = 0.75): number {
  const car = race.car;
  closestPoint(track, car.x, car.y, cp, race.progress);
  const speed = Math.hypot(car.vx, car.vy);
  const look = pointAt(track, cp.s + 160 + speed * 10);
  const dx = look.x - car.x;
  const dy = look.y - car.y;
  const len = Math.hypot(dx, dy) || 1;
  const fx = cosA(car.heading);
  const fy = sinA(car.heading);
  const sinErr = (fx * dy - fy * dx) / len;
  const cosErr = (fx * dx + fy * dy) / len;
  if (cosErr < brakeAngle && speed > 5) return INPUT_BRAKE;
  if (sinErr > 0.02) return INPUT_RIGHT;
  if (sinErr < -0.02) return INPUT_LEFT;
  return 0;
}

/** Drives a whole run with {@link autopilotInput}; returns the race and the recorded inputs. */
export function autopilotRun(track: Track): { race: RaceState; inputs: number[] } {
  const race = createRace(track);
  const ev = createEvents();
  const inputs: number[] = [];
  while (!race.finished && race.tick < MAX_TICKS) {
    const input = autopilotInput(track, race);
    inputs.push(input);
    stepRace(race, track, input, ev);
  }
  return { race, inputs };
}
