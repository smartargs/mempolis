import { INPUT_LEFT, INPUT_RIGHT } from './constants.ts';
import type { CarState } from './state.ts';

export interface Controls {
  steer: number;
  braking: boolean;
}

export function readControls(input: number, coast: boolean): Controls {
  const left = !coast && (input & INPUT_LEFT) !== 0;
  const right = !coast && (input & INPUT_RIGHT) !== 0;
  const braking = left && right;
  const steer = braking ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
  return { steer, braking };
}

export function trackHold(car: CarState, steer: number): void {
  if (steer !== 0 && steer === car.holdDir) {
    car.holdTicks++;
  } else {
    car.holdDir = steer;
    car.holdTicks = steer === 0 ? 0 : 1;
  }
}
