import { buildTrack, lapCount, rulesKey, startPosition, TICK_RATE, validateTrack, verifyLap, type Track } from './sim/index.ts';
import type { AuthorRun } from './medals/index.ts';

/** Grid coordinates in driving order. */
export type Anchor = [number, number];
/** A circuit the builder can edit, including incomplete sketches. */
export interface Draft {
  name: string;
  time: 'day' | 'night';
  surface?: 'city' | 'dirt';
  laps?: number;
  /** Opt in to a circular road. Moving a cardinal point returns the draft to normal spline editing. */
  circle?: boolean;
  /** Millionths of a lap from the first point. Omitted for the original start. */
  start?: number;
  points: Anchor[];
}

/** Limits shared by the editor, player and remote replay verifier. */
export const GRID = { width: 32, height: 20, tile: 200, limit: 96 } as const;

/** Validate public names while allowing older drafts to be opened for renaming. */
export function trackNameIssue(value: string): string | null {
  const name = value.normalize('NFC');
  if (value.length > 32 || name.length > 32) return 'Use up to 32 characters.';
  if (/[^\p{L}\p{Nd} -]|\p{Default_Ignorable_Code_Point}/u.test(name)) {
    return 'Use only letters, numbers, spaces and hyphens.';
  }
  if (!/[\p{L}\p{Nd}]/u.test(name)) return 'Include at least one letter or number.';
  return null;
}

function isCircle({ circle, points }: Draft): boolean {
  if (!circle || points.length !== 4) return false;
  const [[x, y], [a, b], [c, d], [e, f]] = points;
  const radius = b - y;
  return radius > 0 && Math.abs(a - x) === radius && c === x && d === y + 2 * radius && e === 2 * x - a && b === f;
}

/** Reject malformed imports and strip unrelated data before persistence. */
export function parseDraft(value: unknown): Draft {
  if (!value || typeof value !== 'object') throw new Error('Invalid draft.');
  const { name, time, surface = 'city', points } = value as Draft;
  if (typeof name !== 'string' || name.length > 32 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name) ||
      (surface !== 'city' && surface !== 'dirt') || (time !== 'day' && time !== 'night') || !Array.isArray(points) || points.length > GRID.limit ||
      !points.every(p => Array.isArray(p) && p.length === 2 && p.every(n => typeof n === 'number' && Number.isInteger(n * 2)) &&
        p[0] >= 1 && p[0] <= GRID.width - 1 && p[1] >= 1 && p[1] <= GRID.height - 1)) throw new Error('Invalid draft.');
  if (new Set(points.map(([x, y]) => y * GRID.width * 2 + x)).size !== points.length) {
    throw new Error('Each point must be unique. The circuit closes automatically.');
  }
  const laps = lapCount((value as Draft).laps);
  const start = startPosition((value as Draft).start);
  const draft: Draft = { name, time, surface, points };
  if ((value as Draft).circle === true && isCircle(value as Draft)) draft.circle = true;
  if (laps > 1) draft.laps = laps;
  if (start) draft.start = start;
  return draft;
}

function relative({ points }: Draft): Anchor[] {
  return points.map(([x, y]) => [x - points[0][0], y - points[0][1]]);
}

/** Keep existing token IDs. Version 3 adds a nonzero start to the packed half-grid offsets. */
export function layoutOf(draft: Draft): string {
  const offsets = relative(draft);
  const options: (string | number)[] = draft.surface === 'dirt' ? ['dirt'] : [];
  const laps = lapCount(draft.laps);
  if (laps > 1) options.push(laps);
  const start = startPosition(draft.start);
  if (isCircle(draft)) return JSON.stringify([4, offsets[1], start, ...options]);
  if (!start && offsets.length <= 24 && offsets.every(p => p.every(Number.isInteger))) return JSON.stringify([1, offsets, ...options]);
  const stride = 4 * GRID.height;
  const packed = offsets.map(([x, y]) => (x + GRID.width) * 2 * stride + (y + GRID.height) * 2);
  return JSON.stringify(start ? [3, packed, start, ...options] : [2, packed, ...options]);
}

/** Build closed geometry for the editor even while a corner still needs work. */
export function sketch(draft: Draft): Track {
  return buildTrack({
    id: 'custom-' + layoutOf(draft), name: draft.name.trim(), time: draft.time, surface: draft.surface ?? 'city', version: 1, width: 160,
    laps: lapCount(draft.laps),
    start: draft.start,
    circle: isCircle(draft),
    points: relative(draft).map(([x, y]) => [x * GRID.tile, y * GRID.tile]),
  });
}

/** Allow tight turns on a named loop with distinct routes through intersections. Publication also requires a verified lap. */
export function playable(draft: Draft): Track {
  const clean = parseDraft(draft);
  const problem = trackNameIssue(clean.name);
  if (problem) throw new Error(problem);
  if (clean.points.length < 4) throw new Error('Place at least four points to make a loop.');
  for (const [i, [x, y]] of clean.points.entries()) {
    const [a, b] = clean.points[(i + 1) % clean.points.length];
    if (Math.hypot(x - a, y - b) < 1) throw new Error('Leave one grid space between points.');
  }
  const track = sketch(clean);
  if (validateTrack(track).length) throw new Error('Separate the roads or cross at a wider angle.');
  return track;
}

/** The current verifier and leaderboard accept up to five minutes for the entire race. */
export const MAX_RACE_TICKS = 5 * 60 * TICK_RATE;

/** Validate the bounded recording against this exact layout and simulation. */
export function authorLap(track: Track, value: unknown): AuthorRun {
  const { inputs, finishTicks } = (value ?? {}) as AuthorRun;
  if (typeof inputs !== 'string' || inputs.length > 7500 || !Number.isFinite(finishTicks)) throw new Error('Invalid lap.');
  const bytes = Uint8Array.from(atob(inputs), c => c.charCodeAt(0));
  const ticks = bytes.reduce((n, b) => n + (b & 63) + 1, 0);
  if (ticks > MAX_RACE_TICKS || !verifyLap(track, { rules: rulesKey(track), finishTicks, inputs: bytes })) {
    throw new Error('The recording does not finish this circuit.');
  }
  return { inputs, finishTicks };
}

/** Validated circuit and author proof with their canonical wire representation. */
export interface Publication { layout: string; name: string; record: string; draft: Draft; run: AuthorRun }

/** Rebuild the public record instead of signing user-supplied bytes. */
export function publication(value: unknown): Publication {
  const request = value as { draft: unknown; run: unknown; rules: unknown };
  const draft = parseDraft(request.draft);
  const track = playable(draft);
  draft.name = draft.name.normalize('NFC').trim().replace(/ +/g, ' ');
  const rules = rulesKey(track);
  if (request.rules !== rules) throw new Error('Drive a full race under the current rules.');
  const run = authorLap(track, request.run);
  const record = JSON.stringify({ draft, rules, run });
  if (new TextEncoder().encode(record).length > 8192) throw new Error('Recording too large.');
  return { layout: layoutOf(draft), name: draft.name, record, draft, run };
}
