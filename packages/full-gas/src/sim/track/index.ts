export type { CenterlinePoint, ClosestPoint, Crossing, FinishLine, Track, TrackDef } from './types.ts';
export { MAX_LAPS, lapCount } from './laps.ts';
export { buildTrack, LAP_UNITS, startPosition } from './build.ts';
export { closestPoint, pointAt, roadPointAt } from './query.ts';
export { layoutIssue, validateTrack, type LayoutIssue } from './validate.ts';
