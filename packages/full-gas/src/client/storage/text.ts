import { STORAGE_PREFIX } from './prefix.ts';

/** Reads a persisted string, or null when unset or storage is unavailable. */
export function loadText(name: string): string | null {
  try {
    return localStorage.getItem(STORAGE_PREFIX + name);
  } catch {
    return null;
  }
}

/** Persists a string. Silently does nothing when storage is unavailable. */
export function saveText(name: string, value: string): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + name, value);
  } catch {
    return;
  }
}
