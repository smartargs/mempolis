import type { Particle, TrailPoint, TyrePuff } from '../effects/index.ts';
import type { BackdropView } from './view.ts';
import type { Pose } from '../pose/index.ts';

/** How to draw the player's car this frame. */
export interface CarView extends Pose {
  /** Speed as a fraction of maximum while under power, zero at rest or coasting. */
  drive: number;
  braking: boolean;
  boosting: boolean;
  /** Underglow colour while charging a drift, else null. */
  glow: string | null;
}

/** How to draw the ghost car this frame. */
export interface GhostView extends Pose {
  /** Overall opacity, 0..1. */
  alpha: number;
  author: boolean;
}

/** Visual effects to draw this frame. */
export interface EffectsView {
  readonly dirt: boolean;
  readonly trails: readonly TrailPoint[];
  readonly particles: readonly Particle[];
  readonly puffs: readonly TyrePuff[];
}

/** Everything the renderer needs for one frame. */
export interface FrameView {
  camX: number;
  camY: number;
  /** CSS pixels per world pixel. */
  zoom: number;
  shakeX: number;
  shakeY: number;
  car: CarView;
  ghost: GhostView | null;
  /** Signed distance along the route, used for the stripe and active junction. */
  progress: number;
  tick: number;
  effects: EffectsView;
}

/** A race surface drawn in world coordinates before the timing stripe and vehicles. */
export interface Backdrop {
  readonly ground: string;
  draw(ctx: CanvasRenderingContext2D, view: BackdropView): void;
}

/** Vehicle artwork supplied by the host game, independent of the driving model. */
export interface VehiclePainter {
  drawCar(ctx: CanvasRenderingContext2D, car: CarView, tick: number, night: boolean): void;
  drawGhost(ctx: CanvasRenderingContext2D, ghost: GhostView): void;
}
