import type { CenterlinePoint, ClosestPoint, Track } from './types.ts';

function sampleIndexBelow(cum: Float64Array, target: number): number {
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  return lo;
}

type Geometry = Pick<Track, 'xs' | 'ys' | 'cum' | 'length'>;

/** Distance from a lap's start given a distance from the first control point. */
export function fromStart(track: Pick<Track, 'length' | 'startDistance'>, distance: number): number {
  const s = distance - track.startDistance;
  return s < 0 ? s + track.length : s;
}

/** Point and unit tangent at distance s from the timing line, wrapping around the circuit. */
export function pointAt(track: Track, s: number): CenterlinePoint {
  return roadPointAt(track, s + track.startDistance);
}

/** Sample the road from its first control point independently of the timing line. */
export function roadPointAt(track: Geometry, s: number): CenterlinePoint {
  const { xs, ys, cum } = track;
  const remainder = s % track.length;
  const target = remainder < 0 ? remainder + track.length : remainder;
  const lo = xs.length > 1 ? sampleIndexBelow(cum, target) : 0;
  const hi = xs.length > 1 ? lo + 1 : 0;
  const segLen = cum[hi] - cum[lo];
  const t = segLen > 0 ? (target - cum[lo]) / segLen : 0;
  const dx = xs[hi] - xs[lo];
  const dy = ys[hi] - ys[lo];
  const len = Math.sqrt(dx * dx + dy * dy);
  return {
    x: xs[lo] + dx * t,
    y: ys[lo] + dy * t,
    tx: len > 0 ? dx / len : 1,
    ty: len > 0 ? dy / len : 0,
  };
}

/** Project onto the centerline. With prior progress, stay on the current branch through crossings. */
export function closestPoint(track: Track, x: number, y: number, out: ClosestPoint, progress?: number): ClosestPoint {
  const { xs, ys, cum } = track;
  let bestD2 = Infinity;
  let bestX = 0;
  let bestY = 0;
  let bestSeg = 0;
  let bestT = 0;
  const n = xs.length - 1;
  let begin = 0, end = n;
  if (progress !== undefined && (track.crossings.length || track.def.points.length > 24)) {
    const s = (((progress + track.startDistance) % track.length) + track.length) % track.length;
    const span = track.def.width;
    if (2 * span < track.length) {
      begin = sampleIndexBelow(cum, (s - span + track.length) % track.length);
      end = sampleIndexBelow(cum, (s + span) % track.length) + 1;
      if (end <= begin) end += n;
    }
  }
  for (let k = begin; k < end; k++) {
    const i = k >= n ? k - n : k;
    const ax = xs[i];
    const ay = ys[i];
    const dx = xs[i + 1] - ax;
    const dy = ys[i + 1] - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / len2 : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    const ex = x - cx;
    const ey = y - cy;
    const d2 = ex * ex + ey * ey;
    if (d2 < bestD2 || (d2 === bestD2 && i < bestSeg)) {
      bestD2 = d2;
      bestX = cx;
      bestY = cy;
      bestSeg = i;
      bestT = t;
    }
  }
  out.x = bestX;
  out.y = bestY;
  out.d2 = bestD2;
  out.seg = bestSeg;
  out.s = fromStart(track, cum[bestSeg] + (cum[bestSeg + 1] - cum[bestSeg]) * bestT);
  return out;
}
