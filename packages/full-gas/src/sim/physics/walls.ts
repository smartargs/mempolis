import { ANGLE_MASK, cosA, headingFromVector, sinA } from '../math/index.ts';
import { closestPoint, type ClosestPoint, type Track } from '../track/index.ts';
import { PHYSICS } from './constants.ts';
import { endDrift } from './drift.ts';
import type { CarState, StepEvents } from './state.ts';

const HEAD_ON_THRESHOLD = 0.2;
const HALF_TURN = 32768;

const nearest: ClosestPoint = { x: 0, y: 0, d2: 0, seg: 0, s: 0 };

function absorbImpact(car: CarState, ux: number, uy: number, into: number, freshHit: boolean): void {
  car.vx -= ux * into;
  car.vy -= uy * into;
  if (freshHit) {
    const speed = Math.sqrt(car.vx * car.vx + car.vy * car.vy);
    if (speed > 0) {
      const kept = Math.max(0, speed - PHYSICS.wallImpactLoss * into) / speed;
      car.vx *= kept;
      car.vy *= kept;
    }
  }
  car.vx -= ux * into * PHYSICS.wallBounce;
  car.vy -= uy * into * PHYSICS.wallBounce;
}

function wallTangentHeading(car: CarState, track: Track, ux: number, uy: number, seg: number): number {
  let tx = -uy;
  let ty = ux;
  let along = cosA(car.heading) * tx + sinA(car.heading) * ty;
  if (along > -HEAD_ON_THRESHOLD && along < HEAD_ON_THRESHOLD) {
    along = (track.xs[seg + 1] - track.xs[seg]) * tx + (track.ys[seg + 1] - track.ys[seg]) * ty;
  }
  if (along < 0) {
    tx = -tx;
    ty = -ty;
  }
  return headingFromVector(tx, ty);
}

function alignNoseWithWall(car: CarState, track: Track, ux: number, uy: number, freshHit: boolean): void {
  const noseIntoWall = cosA(car.heading) * ux + sinA(car.heading) * uy > 0;
  if (!noseIntoWall) return;
  const target = wallTangentHeading(car, track, ux, uy, nearest.seg);
  const diff = ((target - car.heading + HALF_TURN) & ANGLE_MASK) - HALF_TURN;
  const max = freshHit
    ? Math.max(PHYSICS.wallAlignRate, Math.abs(Math.trunc(diff * PHYSICS.wallDeflect)))
    : PHYSICS.wallAlignRate;
  const step = diff > max ? max : diff < -max ? -max : diff;
  car.heading = (car.heading + step) & ANGLE_MASK;
}

function reportWallContact(car: CarState, track: Track, ux: number, uy: number, into: number, ev: StepEvents): void {
  car.wallContact = true;
  ev.wallHit = true;
  ev.wallImpact = into > 0 ? into : 0;
  ev.wallX = nearest.x + ux * track.halfWidth;
  ev.wallY = nearest.y + uy * track.halfWidth;
  if (car.drifting) {
    endDrift(car);
    ev.driftCancelled = true;
  }
}

/** Resolves wall contact and returns the position along the centreline. */
export function moveAndCollide(car: CarState, track: Track, ev: StepEvents, progress?: number): number {
  let px = car.x + car.vx;
  let py = car.y + car.vy;
  closestPoint(track, px, py, nearest, progress);
  const limit = track.halfWidth - PHYSICS.carRadius;
  const freshHit = !car.wallContact;
  car.wallContact = false;
  if (nearest.d2 > limit * limit) {
    const d = Math.sqrt(nearest.d2);
    const ux = (px - nearest.x) / d;
    const uy = (py - nearest.y) / d;
    px = nearest.x + ux * limit;
    py = nearest.y + uy * limit;
    const into = car.vx * ux + car.vy * uy;
    if (into > 0) absorbImpact(car, ux, uy, into, freshHit);
    alignNoseWithWall(car, track, ux, uy, freshHit);
    car.vx *= PHYSICS.scrape;
    car.vy *= PHYSICS.scrape;
    reportWallContact(car, track, ux, uy, into, ev);
  }
  car.x = px;
  car.y = py;
  return nearest.s;
}
