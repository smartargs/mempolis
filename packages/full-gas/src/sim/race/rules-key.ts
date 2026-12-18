import type { Track } from '../track/index.ts';
import { SIM_VERSION } from './race.ts';

/** Identifies a track layout under the current simulation rules; times are only comparable under the same key. */
export function rulesKey(track: Track): string {
  return `${track.def.id}@${track.def.version}${track.def.surface === 'dirt' ? ':dirt' : ''}:sim${SIM_VERSION}`;
}
