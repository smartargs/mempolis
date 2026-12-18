import { cosA, sinA } from '../math/index.ts';
import { PHYSICS } from './constants.ts';
import type { CarState } from './state.ts';

function gripFor(car: CarState): number {
  if (car.slipTicks > 0) return PHYSICS.gripSlip;
  return car.drifting ? PHYSICS.gripDrift : PHYSICS.gripNormal;
}

function applyGrip(car: CarState, lateral: number, dirt: boolean): number {
  let cancel = lateral * (1 - gripFor(car));
  if (cancel > PHYSICS.gripLimit) cancel = PHYSICS.gripLimit;
  else if (cancel < -PHYSICS.gripLimit) cancel = -PHYSICS.gripLimit;
  return lateral - (dirt ? cancel * 0.65 : cancel);
}

function brake(forward: number): number {
  if (forward > PHYSICS.brakeMinSpeed) return Math.max(PHYSICS.brakeMinSpeed, forward - PHYSICS.brakeDecel);
  return Math.min(PHYSICS.brakeMinSpeed, forward + PHYSICS.accelBase);
}

function accelerate(car: CarState, forward: number): number {
  if (car.boostTicks > 0) return Math.min(PHYSICS.maxSpeed, forward + PHYSICS.boostAccel);
  const target = car.drifting ? PHYSICS.driftSpeed : PHYSICS.cruiseSpeed;
  if (forward < target) {
    const accel = PHYSICS.accelBase + PHYSICS.accelLow * (1 - forward / PHYSICS.cruiseSpeed);
    return Math.min(target, forward + accel);
  }
  if (car.drifting) return Math.max(target, forward - PHYSICS.driftDecel);
  const gain = PHYSICS.straightAccel - PHYSICS.turnDecel * car.steerLock ** 2;
  return Math.min(PHYSICS.maxSpeed, Math.max(target, forward + gain));
}

function updateForwardSpeed(car: CarState, forward: number, braking: boolean, coast: boolean): number {
  if (coast) return forward > PHYSICS.coastDecel ? forward - PHYSICS.coastDecel : 0;
  if (braking) return brake(forward);
  if (car.slipTicks > 0) return forward * PHYSICS.slipDrag;
  return accelerate(car, forward);
}

function countDownTimers(car: CarState): void {
  if (car.boostTicks > 0) car.boostTicks--;
  if (car.slipTicks > 0) car.slipTicks--;
}

export function updateVelocity(car: CarState, braking: boolean, coast: boolean, dirt: boolean): void {
  const fx = cosA(car.heading);
  const fy = sinA(car.heading);
  const nx = -fy;
  const ny = fx;
  const lateral = applyGrip(car, car.vx * nx + car.vy * ny, dirt);
  const initial = car.vx * fx + car.vy * fy;
  const target = updateForwardSpeed(car, initial, braking, coast);
  const forward = dirt && !coast ? initial + (target - initial) * 0.8 : target;
  countDownTimers(car);
  car.vx = fx * forward + nx * lateral;
  car.vy = fy * forward + ny * lateral;
  const speed2 = car.vx * car.vx + car.vy * car.vy;
  if (speed2 > PHYSICS.maxSpeed * PHYSICS.maxSpeed) {
    const scale = PHYSICS.maxSpeed / Math.sqrt(speed2);
    car.vx *= scale;
    car.vy *= scale;
  }
}
