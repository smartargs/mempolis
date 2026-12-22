import { STORAGE_PREFIX } from './prefix.ts';

/** A personal best as persisted locally. */
export interface StoredBest {
  finishTicks: number;
  /** Base64 of the run-length encoded inputs. */
  inputs: string;
  savedAt: number;
  /** Cosmetic selected at race start, independent of input verification. */
  carId?: string;
}

/** Loads the best run stored under `key`, or null when missing or malformed. */
export function loadBest(key: string): StoredBest | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + 'best:' + key);
    if (!raw) return null;
    const v = JSON.parse(raw) as StoredBest;
    return typeof v.finishTicks === 'number' && typeof v.inputs === 'string' ? v : null;
  } catch {
    return null;
  }
}

/** Stores a best run under `key`. A full or disabled storage leaves the run valid for this session only. */
export function saveBest(key: string, best: StoredBest): boolean {
  try {
    localStorage.setItem(STORAGE_PREFIX + 'best:' + key, JSON.stringify(best));
    return true;
  } catch {
    return false;
  }
}
