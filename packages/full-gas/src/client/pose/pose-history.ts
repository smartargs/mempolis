import { angleToRadians, type CarState } from '../../sim/index.ts';

/** A car position for drawing, between two simulation ticks. */
export interface Pose {
  x: number;
  y: number;
  /** Radians. */
  angle: number;
}

/** Remembers a car's pose at the previous tick so frames can be drawn between ticks. */
export class PoseHistory {
  private x = 0;
  private y = 0;
  private heading = 0;

  /** Records the car's current pose as the previous tick's pose. Call before stepping the car. */
  capture(car: CarState): void {
    this.x = car.x;
    this.y = car.y;
    this.heading = car.heading;
  }

  /** The pose `alpha` (0..1) of the way from the captured pose to the car's current pose. */
  interpolate(car: CarState, alpha: number): Pose {
    const dh = ((car.heading - this.heading + 32768) & 0xffff) - 32768;
    return {
      x: this.x + (car.x - this.x) * alpha,
      y: this.y + (car.y - this.y) * alpha,
      angle: angleToRadians(this.heading + dh * alpha),
    };
  }
}
