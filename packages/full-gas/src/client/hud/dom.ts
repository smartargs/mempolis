/** Looks up an element that index.html is required to contain. */
export function requireElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} in index.html`);
  return el as T;
}

/** Formats a signed time difference in seconds as "−0.214", "+0.380" or "±0.000". */
export function formatSignedSeconds(seconds: number): { text: string; trend: 'better' | 'worse' | 'even' } {
  const abs = Math.abs(seconds).toFixed(3);
  if (abs === '0.000') return { text: '±0.000', trend: 'even' };
  return seconds < 0 ? { text: `−${abs}`, trend: 'better' } : { text: `+${abs}`, trend: 'worse' };
}
