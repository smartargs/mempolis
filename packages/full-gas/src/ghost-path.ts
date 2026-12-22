import { createEvents, createRace, formatTime, SIM_VERSION, stepRace, TICK_RATE, type Track } from './sim/index.ts';
import { MAX_RACE_TICKS } from './draft.ts';

/** Public playback uses sparse, rounded positions and headings. Controls stay in the archive. */
export interface GhostPath {
  finishTicks: number;
  samples: number[];
}

export const GHOST_INTERVAL = TICK_RATE / 15;

export interface DriverGhost extends GhostPath {
  /** Optional cosmetic. Older published runs only have the path. */
  carId?: string;
  address: string;
  time: number;
  week: number | null;
  sim: number;
}

/** Both the invitation and the race resolve the same immutable challenge. */
export async function loadDriverGhost(circuit: string, hash: string): Promise<DriverGhost> {
  if (!/^[0-9a-f]{64}$/.test(circuit) || !/^[0-9a-f]{64}$/.test(hash)) throw new Error('Invalid challenge.');
  const response = await fetch('/tracks-api/ghosts', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ circuit, hash }), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Ghost unavailable.');
  const ghost = await response.json() as DriverGhost;
  if (ghost.sim !== SIM_VERSION || !validGhostPath(ghost) || !/^[1-9A-HJ-NP-Za-km-z]{34}$/.test(ghost.address) ||
      Number(formatTime(ghost.finishTicks).replace('.', '')) !== ghost.time) throw new Error('Invalid racing line.');
  return ghost;
}

export function ghostPath(track: Track, inputs: Uint8Array, finishTicks: number): GhostPath {
  if (inputs.length > MAX_RACE_TICKS) throw new Error('Recording too long.');
  const race = createRace(track);
  const events = createEvents();
  const samples: number[] = [];
  function sample() {
    const { x, y, heading } = race.car;
    samples.push(Math.round(x), Math.round(y), Math.round(heading / 256) & 255);
  }
  sample();
  for (const input of inputs) {
    stepRace(race, track, input, events);
    if (race.tick % GHOST_INTERVAL === 0 || race.finished) sample();
    if (race.finished) break;
  }
  if (!race.finished || race.finishTicks !== finishTicks) throw new Error('Inconsistent ghost time.');
  return { finishTicks, samples };
}

export function validGhostPath(path: GhostPath): boolean {
  const { finishTicks, samples } = path;
  return Number.isFinite(finishTicks) && finishTicks > 0 && finishTicks <= MAX_RACE_TICKS &&
    Array.isArray(samples) && samples.length === 3 * (1 + Math.ceil(finishTicks / GHOST_INTERVAL)) &&
    samples.every((n, i) => Number.isInteger(n) && (i % 3 === 2 ? n >= 0 && n < 256 : Math.abs(n) < 32768));
}
