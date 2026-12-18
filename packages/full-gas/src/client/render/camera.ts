import { PHYSICS } from '../../sim/index.ts';
import type { Pose } from '../pose/index.ts';

const LOOK_AHEAD_TICKS = 22;
const FOLLOW_RATE = 5;
const MIN_VIEW_WIDTH = 1100;
const MIN_VIEW_HEIGHT = 860;
const MAX_SPEED_ZOOM_OUT = 0.1;
const SPEED_ZOOM_OUT_PER_PX = 0.035;

/** A smoothed camera that leads the car in its direction of travel. */
export class Camera {
  /** World position of the screen centre. */
  x = 0;
  y = 0;

  /** Jumps straight to a position. */
  reset(x: number, y: number): void {
    this.x = x;
    this.y = y;
  }

  /** Eases toward a point ahead of the car; call once per animation frame. */
  follow(pose: Pose, vx: number, vy: number, dt: number): void {
    const k = 1 - Math.exp(-dt * FOLLOW_RATE);
    this.x += (pose.x + vx * LOOK_AHEAD_TICKS - this.x) * k;
    this.y += (pose.y + vy * LOOK_AHEAD_TICKS - this.y) * k;
  }

  /** CSS px per world px: shows at least the minimum view on any screen, zooming out slightly above cruise speed. */
  zoom(viewWidth: number, viewHeight: number, speed: number): number {
    const base = Math.min(viewWidth / MIN_VIEW_WIDTH, viewHeight / MIN_VIEW_HEIGHT);
    const overCruise = Math.max(0, speed - PHYSICS.cruiseSpeed);
    return base * (1 - Math.min(MAX_SPEED_ZOOM_OUT, overCruise * SPEED_ZOOM_OUT_PER_PX));
  }
}
