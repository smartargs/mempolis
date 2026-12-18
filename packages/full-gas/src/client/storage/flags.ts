import { STORAGE_PREFIX } from './prefix.ts';

/** Reads a persisted boolean, or `fallback` when unset or storage is unavailable. */
export function loadFlag(name: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(STORAGE_PREFIX + name);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
}

/** Persists a boolean. Silently does nothing when storage is unavailable. */
export function saveFlag(name: string, value: boolean): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + name, value ? '1' : '0');
  } catch {
    return;
  }
}
