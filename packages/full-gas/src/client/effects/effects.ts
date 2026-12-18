import { cosA, sinA, type CarState, type StepEvents } from '../../sim/index.ts';
import { COLORS } from '../theme/index.ts';
import { chargeColor } from './drift-cues.ts';

/** One segment of a tyre trail, in world coordinates. */
export interface TrailSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  /** Tick it was laid down. */
  born: number;
}

/** A short-lived spark or puff, in world coordinates; velocity in px per tick, life in seconds. */
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

/** How long a trail segment stays visible. */
export const TRAIL_LIFE_TICKS = 180;
const MAX_TRAIL = 2400;

/** Visual-only tyre trails, sparks and screen shake. Never feeds back into the simulation. */
export class Effects {
  /** Live trail segments, oldest first. */
  trails: TrailSegment[] = [];
  /** Live particles. */
  particles: Particle[] = [];
  /** Current screen-shake amplitude in CSS px. */
  shake = 0;
  private lastLeft: [number, number] | null = null;
  private lastRight: [number, number] | null = null;

  constructor(private reduceMotion: boolean, private dirt = false) {}

  /** Clears everything, for a new run. */
  reset(): void {
    this.trails.length = 0;
    this.particles.length = 0;
    this.shake = 0;
    this.lastLeft = null;
    this.lastRight = null;
  }

  /** Spawns trails and particles for one simulation tick. */
  onTick(car: CarState, ev: StepEvents, tick: number): void {
    const fx = cosA(car.heading);
    const fy = sinA(car.heading);
    const nx = -fy;
    const ny = fx;
    const lateral = Math.abs(car.vx * nx + car.vy * ny);

    const color = chargeColor(car, tick) ?? (car.braking || car.slipTicks > 0 || lateral > 1.6 ? COLORS.trail : null);
    if (color) {
      const rx = car.x - fx * 15;
      const ry = car.y - fy * 15;
      const left: [number, number] = [rx - nx * 9, ry - ny * 9];
      const right: [number, number] = [rx + nx * 9, ry + ny * 9];
      if (this.lastLeft && this.lastRight) {
        this.trails.push(
          { x1: this.lastLeft[0], y1: this.lastLeft[1], x2: left[0], y2: left[1], color, born: tick },
          { x1: this.lastRight[0], y1: this.lastRight[1], x2: right[0], y2: right[1], color, born: tick },
        );
        if (this.trails.length > MAX_TRAIL) this.trails.splice(0, this.trails.length - MAX_TRAIL);
      }
      this.lastLeft = left;
      this.lastRight = right;
    } else {
      this.lastLeft = null;
      this.lastRight = null;
    }
    while (this.trails.length > 0 && tick - this.trails[0].born > TRAIL_LIFE_TICKS) this.trails.shift();

    if (this.dirt && !this.reduceMotion && car.vx ** 2 + car.vy ** 2 > 9 && tick % 2 === 0) {
      const offset = (tick % 4 ? -1 : 1) * (8 + Math.random() * 4);
      this.spawn(car.x - fx * 20 + nx * offset, car.y - fy * 20 + ny * offset,
        nx * offset * 0.05, ny * offset * 0.05, 0.32, '#ffb86b55', 3 + Math.min(lateral, 4));
    }

    if (ev.wallHit && ev.wallImpact > 0.3) {
      const n = Math.min(14, 4 + Math.round(ev.wallImpact * 3));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 2 + Math.random() * 5;
        this.spawn(ev.wallX, ev.wallY, car.vx * 0.4 + Math.cos(a) * s, car.vy * 0.4 + Math.sin(a) * s, 0.35, i % 2 ? '#ffd166' : '#ff9f43', 2);
      }
      if (!this.reduceMotion) this.shake = Math.max(this.shake, Math.min(9, 2 + ev.wallImpact * 2));
    }

    if (ev.boost > 0) {
      const c = ev.boost === 2 ? COLORS.green : COLORS.cyan;
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 1 + Math.random() * 4;
        this.spawn(car.x, car.y, Math.cos(a) * s, Math.sin(a) * s, 0.5, c, 2.5);
      }
    }
    if (car.boostTicks > 0) {
      for (let i = 0; i < 2; i++) {
        const spread = (Math.random() - 0.5) * 10;
        this.spawn(
          car.x - fx * 24 + nx * spread,
          car.y - fy * 24 + ny * spread,
          -fx * (2 + Math.random() * 2) + car.vx * 0.5,
          -fy * (2 + Math.random() * 2) + car.vy * 0.5,
          0.28,
          Math.random() < 0.5 ? COLORS.cyan : '#ffffff',
          3,
        );
      }
    }
    if (ev.overheat) {
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        this.spawn(car.x, car.y, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.8, '#9aa3c7', 6);
      }
    }
  }

  private spawn(x: number, y: number, vx: number, vy: number, life: number, color: string, size: number): void {
    if (this.particles.length > 600) return;
    this.particles.push({ x, y, vx, vy, life, maxLife: life, color, size });
  }

  /** Advances particles and shake by `dt` seconds; call once per animation frame. */
  update(dt: number): void {
    const k = dt * 60;
    for (const p of this.particles) {
      p.x += p.vx * k;
      p.y += p.vy * k;
      p.vx *= Math.pow(0.92, k);
      p.vy *= Math.pow(0.92, k);
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shake *= Math.pow(0.0001, dt);
    if (this.shake < 0.05) this.shake = 0;
  }
}
