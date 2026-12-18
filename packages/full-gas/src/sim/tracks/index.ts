import { NEON_DISTRICT } from './neonDistrict.ts';
import { SAMPLE_TRACKS, type SampleTrack } from './samples.ts';

export { NEON_DISTRICT, SAMPLE_TRACKS };

/** Playable circuits in hub order, each paired with its environment. */
export const CIRCUITS: readonly SampleTrack[] = [{ def: NEON_DISTRICT, place: 'sprawl' }, ...SAMPLE_TRACKS];
