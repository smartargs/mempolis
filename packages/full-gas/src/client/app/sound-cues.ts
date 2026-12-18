import type { CarState, StepEvents } from '../../sim/index.ts';
import type { Sfx } from '../audio/index.ts';
import { isOverheatWarning } from '../effects/index.ts';

const SCRAPE_SOUND_MIN_IMPACT = 0.6;

/** Plays the one-shot sounds for what happened during a tick, except the finish. */
export function playTickCues(sfx: Sfx, car: CarState, ev: StepEvents): void {
  if (ev.tierUp) sfx.tier(ev.tierUp);
  if (isOverheatWarning(car)) sfx.overheatWarning();
  if (ev.overheat) sfx.overheat();
  if (ev.boost) sfx.boost(ev.boost);
  if (ev.wallHit && ev.wallImpact > SCRAPE_SOUND_MIN_IMPACT) sfx.scrape(ev.wallImpact);
}

/** Updates the continuous engine and tyre sounds for the car; call once per frame. */
export function updateCarSound(sfx: Sfx, car: CarState, active: boolean): void {
  const screech = car.drifting ? 1 : car.braking ? 0.6 : car.slipTicks > 0 ? 0.8 : 0;
  sfx.update(Math.hypot(car.vx, car.vy), car.boostTicks > 0, screech, active);
}
