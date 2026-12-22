import { GHOST_INTERVAL, validGhostPath, type GhostPath } from '../../ghost-path.ts';
import type { Pose } from '../pose/index.ts';
import type { GhostRun } from './ghost-run.ts';

export type RaceGhost = Pick<GhostRun, 'finishTicks' | 'step' | 'reset' | 'pose'>;

/** Interpolate the public racing line on the simulation clock, including across heading wrap. */
export class PathGhost implements RaceGhost {
  private tick = 0;
  readonly finishTicks: number;
  private readonly samples: number[];

  constructor(path: GhostPath) {
    if (!validGhostPath(path)) throw new Error('Invalid ghost path.');
    this.finishTicks = path.finishTicks;
    this.samples = path.samples;
  }

  reset(): void { this.tick = 0; }
  step(): void { this.tick++; }

  pose(alpha: number): Pose {
    const t = Math.max(0, Math.min(this.tick - 1 + alpha, this.finishTicks));
    const s = this.samples;
    const frame = Math.min(Math.floor(t / GHOST_INTERVAL), s.length / 3 - 2);
    const start = frame * GHOST_INTERVAL;
    const mix = (t - start) / Math.min(GHOST_INTERVAL, Math.ceil(this.finishTicks) - start);
    const i = frame * 3;
    const turn = ((s[i + 5] - s[i + 2] + 128) & 255) - 128;
    return {
      x: s[i] + (s[i + 3] - s[i]) * mix,
      y: s[i + 1] + (s[i + 4] - s[i + 1]) * mix,
      angle: (s[i + 2] + turn * mix) * (2 * Math.PI / 256),
    };
  }
}
