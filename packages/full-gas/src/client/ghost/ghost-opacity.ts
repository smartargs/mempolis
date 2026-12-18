const MAX_OPACITY = 0.7;
const MIN_FADE = 0.15;
const FADE_START_PX = 20;
const FADE_RANGE_PX = 90;

/** Ghost opacity for a given distance to the player's car: it fades out as the cars overlap. */
export function ghostOpacity(distance: number): number {
  const fade = Math.min(1, Math.max(MIN_FADE, (distance - FADE_START_PX) / FADE_RANGE_PX));
  return MAX_OPACITY * fade;
}
