import { cosA, sinA } from '../math/index.ts';
import type { Track } from '../track/index.ts';
import { readControls, trackHold } from './controls.ts';
import { updateDrift } from './drift.ts';
import { updateVelocity } from './motion.ts';
import type { CarState, StepEvents } from './state.ts';
import { turnCar, updateSteerLock } from './steering.ts';
import { moveAndCollide } from './walls.ts';

/**
 * Advances the car by one tick from a two-bit input (see INPUT_*). `coast` ignores
 * input and rolls to a stop, as after the finish. Reports events and returns the position along the centreline.
 */
export function stepCar(car: CarState, input: number, track: Track, ev: StepEvents, coast = false, progress?: number): number {
  const { steer, braking } = readControls(input, coast);
  car.braking = braking;
  trackHold(car, steer);

  const forwardSpeed = car.vx * cosA(car.heading) + car.vy * sinA(car.heading);
  updateDrift(car, steer, braking, coast, forwardSpeed, ev);
  if (braking) car.boostTicks = 0;

  updateSteerLock(car, steer);
  turnCar(car, forwardSpeed);
  updateVelocity(car, braking, coast, track.def.surface === 'dirt');
  return moveAndCollide(car, track, ev, progress);
}
