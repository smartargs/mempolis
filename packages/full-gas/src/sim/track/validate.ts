import { arcDistance } from './crossings.ts';
import { fromStart, roadPointAt } from './query.ts';
import type { Crossing, Track } from './types.ts';

const SAME_STRETCH_WIDTHS = 3;
const CURVATURE_SPAN = 3;
const MIN_CORNER_MARGIN = 10;

function findTouchingRoad(track: Track, minGap: number): Extract<LayoutIssue, { kind: 'gap' }> | null {
  const { xs, ys, cum, crossings, length } = track;
  const clearance = track.def.width + Math.max(0, minGap);
  if (!(clearance > 0)) return null;
  const cell = (x: number) => Math.floor(x / clearance);
  const buckets = new Map<number, number[]>();
  const row = cell(length) + 3;
  const same = track.def.width * SAME_STRETCH_WIDTHS;
  const zones = new Map<number, Crossing[]>();
  for (const crossing of crossings) {
    const span = clearance / crossing.sine + track.halfWidth;
    for (const at of [crossing.at - length, crossing.at, crossing.at + length]) {
      const first = Math.max(0, cell(at - span)), last = Math.min(cell(length), cell(at + span));
      for (let i = first; i <= last; i++) {
        const list = zones.get(i) ?? [];
        list.push(crossing);
        zones.set(i, list);
      }
    }
  }
  for (let i = 0; i < xs.length - 1; i++) {
    const a = fromStart(track, cum[i]);
    const nearby = zones.get(cell(a));
    const id = cell(xs[i]) + cell(ys[i]) * row;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bucket = buckets.get(id + dy * row + dx);
        if (!bucket) continue;
        for (const j of bucket) {
          const b = fromStart(track, cum[j]);
          if (arcDistance(a, b, length) < same) continue;
          const x = xs[i] - xs[j], y = ys[i] - ys[j];
          if (x * x + y * y >= clearance * clearance) continue;
          const crosses = nearby?.some(({ at, other, sine }) =>
            Math.max(arcDistance(at, a, length), arcDistance(b, other, length)) <= clearance / sine + track.halfWidth);
          if (!crosses) return { kind: 'gap', at: a, other: b };
        }
      }
    }
    const bucket = buckets.get(id);
    if (bucket) bucket.push(i);
    else buckets.set(id, [i]);
  }
  return null;
}

function circumradius(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const ab = Math.hypot(bx - ax, by - ay);
  const bc = Math.hypot(cx - bx, cy - by);
  const ca = Math.hypot(ax - cx, ay - cy);
  const cross = Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  return cross === 0 ? Infinity : (ab * bc * ca) / (2 * cross);
}

function findFoldingCorners(track: Track): LayoutIssue | null {
  const { xs, ys, cum, halfWidth, length } = track;
  const n = xs.length - 1;
  const k = CURVATURE_SPAN;
  const bends: { at: number; radius: number }[] = [];
  for (let i = 0; i < n; i++) {
    const before = (i + n - k) % n, after = (i + k) % n;
    const local = circumradius(xs[before], ys[before], xs[i], ys[i], xs[after], ys[after]);
    if (local >= halfWidth + MIN_CORNER_MARGIN) continue;
    const at = cum[i];
    const a = roadPointAt(track, at - halfWidth), b = roadPointAt(track, at + halfWidth);
    const radius = circumradius(a.x, a.y, xs[i], ys[i], b.x, b.y);
    if (radius >= halfWidth) continue;
    const previous = bends.at(-1);
    if (!previous || at - previous.at > track.def.width) bends.push({ at, radius });
    else if (radius < previous.radius) bends[bends.length - 1] = { at, radius };
  }
  if (!bends.length) return null;
  const last = bends[bends.length - 1];
  if (bends.length > 1 && arcDistance(bends[0].at, last.at, length) <= track.def.width) {
    if (last.radius < bends[0].radius) bends[0] = last;
    bends.pop();
  }
  return { kind: 'corner', at: fromStart(track, bends[0].at), otherBends: bends.slice(1).map(b => fromStart(track, b.at)) };
}

/** A tight bend is advisory. A gap issue means two stretches can merge without a clear crossing. */
export type LayoutIssue = { kind: 'corner'; at: number; otherBends: readonly number[] } | { kind: 'gap'; at: number; other: number };

/** Report a blocking road conflict first, otherwise mark tight bends for optional smoothing. */
export function layoutIssue(track: Track, minGap = 0): LayoutIssue | null {
  return findTouchingRoad(track, minGap) ?? findFoldingCorners(track);
}

/** Report errors that prevent driving. Corner difficulty is up to the creator. */
export function validateTrack(track: Track, minGap = 0): string[] {
  const issue = findTouchingRoad(track, minGap);
  return issue ? ['road sections too close at s=' + issue.at.toFixed(0) + ' and s=' + issue.other.toFixed(0)] : [];
}
