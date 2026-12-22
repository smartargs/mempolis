import { decodeInputs, type Track } from '../../sim/index.ts';
import { GhostRun, PathGhost, type RaceGhost, type GhostChoice } from '../ghost/index.ts';
import type { GhostPath } from '../../ghost-path.ts';
import type { AuthorRun } from '../../medals/index.ts';
import { base64ToBytes } from '../storage/index.ts';
import type { PersonalBest } from './personal-best.ts';

/** Builds the ghost for a {@link GhostChoice}. */
export class Opponents {
  private readonly author: RaceGhost | null;

  constructor(
    track: Track,
    private readonly personalBest: PersonalBest,
    authorRun: AuthorRun | null,
    rival?: GhostPath,
  ) {
    this.author = rival ? new PathGhost(rival) : authorRun
      ? GhostRun.fromRecording(track, decodeInputs(base64ToBytes(authorRun.inputs)), authorRun.finishTicks)
      : null;
  }

  /** Whether this track has a valid author ghost. */
  get hasAuthor(): boolean {
    return this.author !== null;
  }

  /** The selected ghost, or null when hidden. */
  ghostFor(choice: GhostChoice): RaceGhost | null {
    if (choice === 'off') return null;
    if (choice === 'author' && this.author) return this.author;
    return this.personalBest.createGhost();
  }
}
