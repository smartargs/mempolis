/** The full simulated state of one car. */
export interface CarState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Binary angle. */
  heading: number;
  /** Current steering lock, -1 (full left) to 1 (full right). */
  steerLock: number;
  /** Direction held (-1, 0, 1). */
  holdDir: number;
  /** Ticks the current direction has been held. */
  holdTicks: number;
  drifting: boolean;
  /** Direction of the current drift (-1 or 1), else 0. */
  driftDir: number;
  /** Drift charge: ticks spent in the current drift. */
  driftTicks: number;
  boostTicks: number;
  /** Ticks left of the slide after an overheated drift. */
  slipTicks: number;
  braking: boolean;
  wallContact: boolean;
}

/** Things that happened during one tick, for sound and effects. Not part of the simulated state. */
export interface StepEvents {
  driftStart: boolean;
  /** Charge tier reached this tick (1 or 2), else 0. */
  tierUp: number;
  /** Boost tier started this tick (1 or 2), else 0. */
  boost: number;
  overheat: boolean;
  driftCancelled: boolean;
  wallHit: boolean;
  /** Speed lost into the wall this tick. */
  wallImpact: number;
  /** Contact point on the wall. */
  wallX: number;
  wallY: number;
  finished: boolean;
}

/** A fresh, empty events record. */
export function createEvents(): StepEvents {
  return {
    driftStart: false,
    tierUp: 0,
    boost: 0,
    overheat: false,
    driftCancelled: false,
    wallHit: false,
    wallImpact: 0,
    wallX: 0,
    wallY: 0,
    finished: false,
  };
}

/** Clears the per-tick flags of an events record; the wall contact point is kept. */
export function resetEvents(ev: StepEvents): void {
  ev.driftStart = false;
  ev.tierUp = 0;
  ev.boost = 0;
  ev.overheat = false;
  ev.driftCancelled = false;
  ev.wallHit = false;
  ev.wallImpact = 0;
  ev.finished = false;
}

/** A stationary car at (x, y) facing `heading`. */
export function createCar(x: number, y: number, heading: number): CarState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    heading,
    steerLock: 0,
    holdDir: 0,
    holdTicks: 0,
    drifting: false,
    driftDir: 0,
    driftTicks: 0,
    boostTicks: 0,
    slipTicks: 0,
    braking: false,
    wallContact: false,
  };
}
