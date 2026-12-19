import { competitionWeek } from '../../competition.ts';
import { decodeInputs, encodeInputs, rulesKey, type Track } from '../../sim/index.ts';
import { GhostRun } from '../ghost/index.ts';
import { base64ToBytes, bytesToBase64, loadBest, saveBest, type StoredBest } from '../storage/index.ts';

/** The outcome of recording a finished run. */
export interface RecordResult {
  /** The personal best before this run, or null for a first finish. */
  previousTicks: number | null;
  isBest: boolean;
}

/** The player's best run on one track under the current simulation rules. */
export class PersonalBest {
  private readonly key: string;
  private best: StoredBest | null;

  constructor(private readonly track: Track, private readonly weekly = false, source: 'local' | 'published' = 'local') {
    this.key = (source === 'published' ? 'published:' : '') + rulesKey(track);
    this.best = loadBest(this.key);
  }

  /** Finish time of the best run, or null when there is none. */
  get finishTicks(): number | null {
    return this.best?.finishTicks ?? null;
  }

  /** A ghost of the best run, or null when there is none or it no longer reproduces its time. */
  createGhost(): GhostRun | null {
    if (!this.best) return null;
    try {
      const inputs = decodeInputs(base64ToBytes(this.best.inputs));
      return GhostRun.fromRecording(this.track, inputs, this.best.finishTicks);
    } catch {
      return null;
    }
  }

  /** Saves the run if it beats the personal best. */
  record(finishTicks: number, inputs: readonly number[]): RecordResult {
    const previousTicks = this.finishTicks;
    const isBest = previousTicks === null || finishTicks < previousTicks;
    const savedAt = Date.now();
    const key = 'weekly:' + rulesKey(this.track);
    const week = this.weekly && loadBest(key);
    const improved = this.weekly && (!week || competitionWeek(week.savedAt) !== competitionWeek(savedAt) || finishTicks < week.finishTicks);
    if (!isBest && !improved) return { previousTicks, isBest };
    const run = { finishTicks, inputs: bytesToBase64(encodeInputs(inputs)), savedAt };
    if (improved) saveBest(key, run);
    if (isBest) {
      this.best = run;
      saveBest(this.key, this.best);
    }
    return { previousTicks, isBest };
  }
}
