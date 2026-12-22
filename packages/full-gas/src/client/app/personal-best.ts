import { competitionWeek } from '../../competition.ts';
import { decodeInputs, encodeInputs, formatTime, rulesKey, type Track } from '../../sim/index.ts';
import { GhostRun } from '../ghost/index.ts';
import { base64ToBytes, bytesToBase64, loadBest, saveBest, type StoredBest } from '../storage/index.ts';

/** The outcome of recording a finished run. */
export interface RecordResult {
  /** The personal best before this run, or null for a first finish. */
  previousTicks: number | null;
  isBest: boolean;
  /** This finish improved the active board at display precision and survived the storage write. */
  saved: StoredBest | null;
}

/** The player's best run on one track under the current simulation rules. */
export class PersonalBest {
  private readonly key: string;
  private best: StoredBest | null;

  constructor(private readonly track: Track, private readonly weekly = false, source: 'local' | 'published' = 'local',
    private readonly carId?: string) {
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
    const week = this.weekly ? loadBest(key) : null;
    const weeklyTicks = week && Number.isFinite(week.savedAt) && competitionWeek(week.savedAt) === competitionWeek(savedAt)
      ? week.finishTicks : null;
    const improved = this.weekly && (weeklyTicks === null || finishTicks < weeklyTicks);
    if (!isBest && !improved) return { previousTicks, isBest, saved: null };
    const run = { finishTicks, inputs: bytesToBase64(encodeInputs(inputs)), savedAt, carId: this.carId };
    let stored = improved && saveBest(key, run);
    if (isBest) {
      this.best = run;
      const written = saveBest(this.key, run);
      if (!this.weekly) stored = written;
    }
    const prior = this.weekly ? weeklyTicks : previousTicks;
    const saved = stored && (prior === null || formatTime(finishTicks) !== formatTime(prior)) ? run : null;
    return { previousTicks, isBest, saved };
  }
}
