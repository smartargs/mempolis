import type { Crossing, Track } from './types.ts';
import { fromStart } from './query.ts';

const MIN_CROSSING_SINE = 0.4;

/** Shortest distance between two positions on a closed loop. */
export function arcDistance(a: number, b: number, length: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, length - d);
}

/** Locate both passes of each intersection along the actual sampled road. */
export function crossingsOf(track: Pick<Track, 'xs' | 'ys' | 'cum' | 'length' | 'def' | 'startDistance'>): Crossing[] {
  const { xs, ys, cum, length } = track;
  const n = xs.length - 1;
  const left = (i: number) => Math.min(xs[i], xs[i + 1]);
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => left(a) - left(b));
  const result: Crossing[] = [];
  for (let k = 0; k < n; k++) {
    const i = order[k];
    const right = Math.max(xs[i], xs[i + 1]);
    const low = Math.min(ys[i], ys[i + 1]), high = Math.max(ys[i], ys[i + 1]);
    const dx = xs[i + 1] - xs[i], dy = ys[i + 1] - ys[i];
    for (let l = k + 1; l < n && left(order[l]) <= right; l++) {
      const j = order[l];
      if (Math.abs(i - j) <= 1 || Math.abs(i - j) === n - 1) continue;
      if (Math.max(ys[j], ys[j + 1]) < low || Math.min(ys[j], ys[j + 1]) > high) continue;
      const ex = xs[j + 1] - xs[j], ey = ys[j + 1] - ys[j];
      const den = dx * ey - dy * ex;
      if (!den) continue;
      const x = xs[j] - xs[i], y = ys[j] - ys[i];
      const u = (x * ey - y * ex) / den, v = (x * dy - y * dx) / den;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const a = cum[i] + u * (cum[i + 1] - cum[i]);
      const b = cum[j] + v * (cum[j + 1] - cum[j]);
      if (arcDistance(a, b, length) < 3 * track.def.width) continue;
      const sine = Math.abs(den) / ((cum[i + 1] - cum[i]) * (cum[j + 1] - cum[j]));
      if (sine < MIN_CROSSING_SINE) continue;
      const at = fromStart(track, a), other = fromStart(track, b);
      result.push({ at, other, sine }, { at: other, other: at, sine });
    }
  }
  return result.sort((a, b) => a.at - b.at);
}
