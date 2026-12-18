import { PHYSICS } from './constants.ts';
import type { CarState, StepEvents } from './state.ts';

/** Charge tier (0, 1 or 2) reached after `driftTicks` ticks of drifting. */
export function driftTier(driftTicks: number): number {
  if (driftTicks >= PHYSICS.tier2Ticks) return 2;
  if (driftTicks >= PHYSICS.tier1Ticks) return 1;
  return 0;
}

export function endDrift(car: CarState): void {
  car.drifting = false;
  car.driftDir = 0;
  car.driftTicks = 0;
}

function releaseDrift(car: CarState, ev: StepEvents): void {
  const tier = driftTier(car.driftTicks);
  if (tier > 0 && PHYSICS.boostEnabled) {
    car.boostTicks = tier === 2 ? PHYSICS.boostTicksTier2 : PHYSICS.boostTicksTier1;
    ev.boost = tier;
  }
  endDrift(car);
}

function overheat(car: CarState, ev: StepEvents): void {
  endDrift(car);
  car.slipTicks = PHYSICS.slipTicks;
  car.vx *= PHYSICS.slipSpeedFactor;
  car.vy *= PHYSICS.slipSpeedFactor;
  ev.overheat = true;
}

function chargeDrift(car: CarState, ev: StepEvents): void {
  const before = driftTier(car.driftTicks);
  car.driftTicks++;
  const after = driftTier(car.driftTicks);
  if (after > before && PHYSICS.boostEnabled) ev.tierUp = after;
  if (car.driftTicks > PHYSICS.overheatTicks) overheat(car, ev);
}

function canEnterDrift(car: CarState, steer: number, forwardSpeed: number): boolean {
  return (
    steer !== 0 &&
    car.slipTicks === 0 &&
    car.holdTicks >= PHYSICS.driftEntryTicks &&
    forwardSpeed >= PHYSICS.driftMinSpeed
  );
}

export function updateDrift(
  car: CarState,
  steer: number,
  braking: boolean,
  coast: boolean,
  forwardSpeed: number,
  ev: StepEvents,
): void {
  if (car.drifting) {
    if (braking || coast) {
      endDrift(car);
      ev.driftCancelled = true;
    } else if (steer !== car.driftDir) {
      releaseDrift(car, ev);
    } else {
      chargeDrift(car, ev);
    }
  } else if (canEnterDrift(car, steer, forwardSpeed)) {
    car.drifting = true;
    car.driftDir = steer;
    car.driftTicks = 0;
    ev.driftStart = true;
  }
}
