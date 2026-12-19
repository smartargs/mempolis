export type { CenterlinePoint, ClosestPoint, Crossing, FinishLine, Track, TrackDef } from './types.ts';
export { MAX_LAPS, lapCount } from './laps.ts';
export { buildTrack } from './build.ts';
export { closestPoint, pointAt } from './query.ts';
export { layoutIssue, validateTrack, type LayoutIssue } from './validate.ts';
