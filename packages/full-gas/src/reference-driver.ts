import {
  closestPoint, cosA, createEvents, createRace, INPUT_BRAKE, INPUT_LEFT, INPUT_RIGHT, pointAt, sinA, stepRace,
  type ClosestPoint, type RaceState, type Track,
} from './sim/index.ts';

/** How a simulated driver looks ahead and brakes. */
export interface DriverStyle {
  /** Cosine of the heading error below which it brakes. */
  brakeAngle?: number;
  /** Distance it looks ahead at a standstill, in world units. */
  lookAhead?: number;
  /** Ticks it holds an input before deciding again. */
  reaction?: number;
}

/** The next input of a simple driver that steers at a point ahead on the road. */
export function referenceInput(track: Track, race: RaceState, { brakeAngle = 0.75, lookAhead = 160 }: DriverStyle = {}): number {
  const { car } = race;
  const near: ClosestPoint = { x: 0, y: 0, d2: 0, seg: 0, s: 0 };
  closestPoint(track, car.x, car.y, near, race.progress);
  const speed = Math.hypot(car.vx, car.vy);
  const look = pointAt(track, near.s + lookAhead + speed * 10);
  const dx = look.x - car.x, dy = look.y - car.y;
  const distance = Math.hypot(dx, dy) || 1;
  const fx = cosA(car.heading), fy = sinA(car.heading);
  const side = (fx * dy - fy * dx) / distance;
  const ahead = (fx * dx + fy * dy) / distance;
  if (ahead < brakeAngle && speed > 5) return INPUT_BRAKE;
  if (side > 0.02) return INPUT_RIGHT;
  if (side < -0.02) return INPUT_LEFT;
  return 0;
}

/** Drive a whole race with {@link referenceInput} and return it with its recorded inputs. It may not finish within `maxTicks`. */
export function referenceRun(track: Track, maxTicks: number, style: DriverStyle = {}): { race: RaceState; inputs: number[] } {
  const race = createRace(track);
  const events = createEvents();
  const inputs: number[] = [];
  const reaction = style.reaction ?? 1;
  while (!race.finished && race.tick < maxTicks) {
    const input = race.tick % reaction === 0 ? referenceInput(track, race, style) : inputs[inputs.length - 1];
    inputs.push(input);
    stepRace(race, track, input, events);
  }
  return { race, inputs };
}
