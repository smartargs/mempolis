import { ANGLE_MASK } from '../math/index.ts';
import { PHYSICS } from './constants.ts';
import type { CarState } from './state.ts';

const MAX_UNDERSTEER_RATIO = 1.5;

function unwindSteerLock(car: CarState): void {
  const back = car.steerLock > 0 ? -PHYSICS.steerReturn : PHYSICS.steerReturn;
  const next = car.steerLock + back;
  car.steerLock = next * car.steerLock <= 0 ? 0 : next;
}

function buildSteerLock(car: CarState, steer: number): void {
  const next = car.steerLock + steer * PHYSICS.steerRampUp;
  car.steerLock = next > 1 ? 1 : next < -1 ? -1 : next;
}

export function updateSteerLock(car: CarState, steer: number): void {
  if (steer === 0 || car.steerLock * steer < 0) unwindSteerLock(car);
  if (steer !== 0 && car.steerLock * steer >= 0) buildSteerLock(car, steer);
}

function turnRateFor(car: CarState): number {
  if (car.slipTicks > 0) return PHYSICS.slipTurnRate;
  return car.drifting ? PHYSICS.driftTurnRate : PHYSICS.turnRate;
}

function lowSpeedFactor(car: CarState, forwardSpeed: number): number {
  const factor =
    forwardSpeed <= 0 ? 0 : forwardSpeed >= PHYSICS.turnFullSpeed ? 1 : forwardSpeed / PHYSICS.turnFullSpeed;
  return car.wallContact && factor < PHYSICS.wallMinTurn ? PHYSICS.wallMinTurn : factor;
}

function understeerFactor(forwardSpeed: number): number {
  const speedRatio = forwardSpeed <= 0 ? 0 : Math.min(MAX_UNDERSTEER_RATIO, forwardSpeed / PHYSICS.cruiseSpeed);
  return 1 - PHYSICS.turnSpeedLoss * speedRatio;
}

export function turnCar(car: CarState, forwardSpeed: number): void {
  if (car.steerLock === 0) return;
  const rate = turnRateFor(car);
  const turn = Math.trunc(rate * lowSpeedFactor(car, forwardSpeed) * understeerFactor(forwardSpeed) * car.steerLock);
  car.heading = (car.heading + turn) & ANGLE_MASK;
}
