/** Hand-authored course description. Units are world pixels. */
export interface TrackDef {
  id: string;
  name: string;
  /** Bump whenever the racing layout changes; personal bests are stored per version. */
  version: number;
  /** Lighting selected by the track creator for every run. */
  readonly time: 'day' | 'night';
  /** Omitted on legacy asphalt circuits. */
  readonly surface?: 'city' | 'dirt';
  /** Number of complete circuits required to finish. Defaults to one. */
  readonly laps?: number;
  width: number;
  /** Position of the timing line in millionths of a lap from the first control point. */
  readonly start?: number;
  /** Circular road through the four cardinal points starting at the top. */
  readonly circle?: boolean;
  /** Circuit control points in driving order. The first is listed only once. */
  points: ReadonlyArray<readonly [number, number]>;
}

/** The shared start and finish stripe across the road. */
export interface FinishLine {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Unit tangent: the direction a car must cross in. */
  tx: number;
  ty: number;
}

/** One traversal of a junction, its other pass, and the sine of the intersection angle. */
export interface Crossing { at: number; other: number; sine: number }

/** A built track: the sampled centerline plus derived start and finish line. */
export interface Track {
  def: TrackDef;
  readonly laps: number;
  xs: Float64Array;
  ys: Float64Array;
  /** Cumulative distance from the first control point, independent of the timing line. */
  cum: Float64Array;
  readonly startDistance: number;
  length: number;
  halfWidth: number;
  finish: FinishLine;
  readonly crossings: readonly Crossing[];
  startX: number;
  startY: number;
  startHeading: number;
}

/** Result of {@link closestPoint}; reused between calls to avoid allocation. */
export interface ClosestPoint {
  x: number;
  y: number;
  d2: number;
  seg: number;
  /** Distance from the timing line along the centerline. */
  s: number;
}

/** A point on the centerline with its unit tangent. */
export interface CenterlinePoint {
  x: number;
  y: number;
  tx: number;
  ty: number;
}
