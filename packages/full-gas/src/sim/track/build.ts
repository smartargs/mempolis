import { lapCount } from './laps.ts';
import { crossingsOf } from './crossings.ts';
import { roadPointAt } from './query.ts';
import { headingFromVector } from '../math/index.ts';
import type { CenterlinePoint, FinishLine, Track, TrackDef } from './types.ts';

const SAMPLE_SPACING = 24;
const MIN_STEPS_PER_SPAN = 4;
const LINE_OVERHANG = 4;

/** Fixed-point units for an optional start location on the closed road. */
export const LAP_UNITS = 1_000_000;

/** The default start is the first control point. */
export function startPosition(start = 0): number {
  if (!Number.isInteger(start) || start < 0 || start >= LAP_UNITS) throw new Error('Invalid start position.');
  return start;
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3)
  );
}

function controlCoordinate(def: TrackDef, axis: 0 | 1): (i: number) => number {
  const pts = def.points;
  const m = pts.length;
  return (i) => pts[(i + m) % m][axis];
}

function sampleCenterline(def: TrackDef): { xs: number[]; ys: number[] } {
  const pts = def.points;
  if (def.circle) {
    const [x, y] = pts[0];
    const radius = (pts[2][1] - y) / 2;
    const direction = Math.sign(pts[1][0] - x);
    if (pts.length !== 4 || !(radius > 0) || !direction || pts[2][0] !== x ||
        pts[1][1] !== y + radius || pts[3][1] !== y + radius ||
        pts[1][0] !== x + direction * radius || pts[3][0] !== x - direction * radius) throw new Error('Invalid circle');
    const steps = 4 * Math.ceil(Math.PI * radius / (2 * SAMPLE_SPACING));
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < steps; i++) {
      const angle = 2 * Math.PI * i / steps;
      xs.push(x + direction * Math.round(radius * Math.sin(angle) * 1e6) / 1e6);
      ys.push(y + radius - Math.round(radius * Math.cos(angle) * 1e6) / 1e6);
    }
    return { xs: [...xs, x], ys: [...ys, y] };
  }
  const m = pts.length;
  const px = controlCoordinate(def, 0);
  const py = controlCoordinate(def, 1);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < m; i++) {
    const dx = px(i + 1) - px(i);
    const dy = py(i + 1) - py(i);
    const steps = Math.max(MIN_STEPS_PER_SPAN, Math.ceil(Math.sqrt(dx * dx + dy * dy) / SAMPLE_SPACING));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      xs.push(catmullRom(px(i - 1), px(i), px(i + 1), px(i + 2), t));
      ys.push(catmullRom(py(i - 1), py(i), py(i + 1), py(i + 2), t));
    }
  }
  xs.push(pts[0][0]);
  ys.push(pts[0][1]);
  return { xs, ys };
}

function cumulativeLengths(xs: number[], ys: number[]): Float64Array {
  const cum = new Float64Array(xs.length);
  for (let i = 1; i < xs.length; i++) {
    const dx = xs[i] - xs[i - 1];
    const dy = ys[i] - ys[i - 1];
    cum[i] = cum[i - 1] + Math.sqrt(dx * dx + dy * dy);
  }
  return cum;
}

function finishLine(p: CenterlinePoint, halfWidth: number): FinishLine {
  const half = halfWidth + LINE_OVERHANG;
  const nx = -p.ty;
  const ny = p.tx;
  return {
    ax: p.x - nx * half,
    ay: p.y - ny * half,
    bx: p.x + nx * half,
    by: p.y + ny * half,
    tx: p.tx,
    ty: p.ty,
  };
}

/** Builds a track from its definition: samples the smoothed centerline and places the timing line. */
export function buildTrack(def: TrackDef): Track {
  if (def.points.length < 3) throw new Error(`Track ${def.id} needs at least three points for a circuit`);
  for (const [i, [x, y]] of def.points.entries()) {
    const [nx, ny] = def.points[(i + 1) % def.points.length];
    if (!Number.isFinite(x) || !Number.isFinite(y) || (x === nx && y === ny)) {
      throw new Error(`Track ${def.id} has an invalid span at point ${i}`);
    }
  }
  const { xs, ys } = sampleCenterline(def);
  const cum = cumulativeLengths(xs, ys);
  const geometry = { xs: Float64Array.from(xs), ys: Float64Array.from(ys), cum, length: cum[xs.length - 1] };
  const startDistance = startPosition(def.start) / LAP_UNITS * geometry.length;
  const start = roadPointAt(geometry, startDistance);
  const road = {
    def,
    laps: lapCount(def.laps),
    ...geometry,
    startDistance,
    halfWidth: def.width / 2,
    finish: finishLine(start, def.width / 2),
    startX: start.x,
    startY: start.y,
    startHeading: headingFromVector(start.tx, start.ty),
  };
  return { ...road, crossings: crossingsOf(road) };
}
