import { PHYSICS, driftTier, type CarState } from '../../sim/index.ts';
import { COLORS } from '../theme/index.ts';

const OVERHEAT_WARN_TICKS = 16;

/** Drift charge colour shared by the trail and the underglow, or null when not drifting. */
export function chargeColor(car: CarState, tick: number): string | null {
  if (!car.drifting) return null;
  if (car.driftTicks > PHYSICS.overheatTicks - OVERHEAT_WARN_TICKS) {
    return tick % 6 < 3 ? COLORS.warn : COLORS.trail;
  }
  if (!PHYSICS.boostEnabled) return COLORS.trail;
  const tier = driftTier(car.driftTicks);
  return tier === 2 ? COLORS.green : tier === 1 ? COLORS.cyan : COLORS.trail;
}

/** True on the one tick where the overheat warning should start. */
export function isOverheatWarning(car: CarState): boolean {
  return car.drifting && car.driftTicks === PHYSICS.overheatTicks - OVERHEAT_WARN_TICKS;
}
