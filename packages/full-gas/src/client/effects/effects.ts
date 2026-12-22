import { cosA, sinA, type CarState, type StepEvents } from '../../sim/index.ts';
import { COLORS } from '../theme/index.ts';
import { chargeColor } from './drift-cues.ts';

/** Both rear contact patches at one tick, in world coordinates. */
export interface TrailPoint {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  color: string;
  /** Tick it was laid down. */
  born: number;
}

/** World coordinates, velocity in px per tick, life in seconds. */
interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

export interface Particle extends Mote {
  color: string;
}

export interface TyrePuff extends Mote {
  opacity: number;
  variant: number;
}

/** How long a trail segment stays visible. */
export const TRAIL_LIFE_TICKS = 180;
// At 40 puffs a second this covers half a second plus an overheat burst.
const MAX_PUFFS = 26;
export const PUFF_VARIANTS = 4;

/** Visual-only tyre trails, sparks and screen shake. Never feeds back into the simulation. */
export class Effects {
  /** Live tyre positions, oldest first. A gap in ticks starts a new pair of tracks. */
  readonly trails: TrailPoint[] = [];
  /** Live particles. */
  readonly particles: Particle[] = [];
  /** Reuse spray slots in spawn order, skipping expired puffs when drawing. */
  readonly puffs: TyrePuff[] = [];
  private nextPuff = 0;
  /** Current screen-shake amplitude in CSS px. */
  shake = 0;

  constructor(private readonly reduceMotion: boolean, readonly dirt = false) {}

  /** Clears everything, for a new run. */
  reset(): void {
    this.trails.length = 0;
    this.particles.length = 0;
    this.puffs.length = 0;
    this.nextPuff = 0;
    this.shake = 0;
  }

  /** Spawns trails and particles for one simulation tick. */
  onTick(car: CarState, ev: StepEvents, tick: number): void {
    const fx = cosA(car.heading);
    const fy = sinA(car.heading);
    const nx = -fy;
    const ny = fx;
    const sideways = car.vx * nx + car.vy * ny;
    const lateral = Math.abs(sideways);

    const color = chargeColor(car, tick) ?? (car.braking || car.slipTicks > 0 || lateral > 1.6 ? COLORS.trail : null);
    if (color && car.vx ** 2 + car.vy ** 2 > 1) {
      const rx = car.x - fx * 15;
      const ry = car.y - fy * 15;
      this.trails.push({
        lx: rx - nx * 9, ly: ry - ny * 9, rx: rx + nx * 9, ry: ry + ny * 9, color, born: tick,
      });
    }
    while (this.trails.length > 0 && tick - this.trails[0].born > TRAIL_LIFE_TICKS) this.trails.shift();

    if (!this.reduceMotion && (this.dirt || color || ev.overheat)) {
      const speed = Math.hypot(car.vx, car.vy);
      if (speed > 3) {
        const slip = Math.min(1, lateral / 5 + (car.braking ? 0.45 : 0));
        const strength = Math.min(1, speed / 10) * ((this.dirt ? 0.6 : 0.28) + slip * 0.6);
        // Alternate rear wheels. A hard slide kicks up a wider, denser wake.
        if (speed < 6 ? tick % 2 === 0 : tick % 3 !== 2) {
          this.puff(car, fx, fy, sideways, this.nextPuff % 2 ? -1 : 1, strength);
        }
        if (ev.overheat) {
          for (let i = 0; i < 6; i++) this.puff(car, fx, fy, sideways, i % 2 ? -1 : 1, 1.5);
        }
      }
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
  }

  private puff(car: CarState, fx: number, fy: number, sideways: number, side: number, strength: number): void {
    const offset = side * (8 + Math.random() * 3);
    const back = 15 + Math.random() * 5;
    const spread = sideways * 0.22 + side * (0.25 + Math.random() * strength);
    const kick = Math.random() * 1.3;
    const p = this.puffs[this.nextPuff] ??= {
      x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, opacity: 0, size: 0, variant: 0,
    };
    this.nextPuff = (this.nextPuff + 1) % MAX_PUFFS;
    p.x = car.x - fx * back - fy * offset;
    p.y = car.y - fy * back + fx * offset;
    p.vx = -fx * kick - fy * spread;
    p.vy = -fy * kick + fx * spread;
    p.life = p.maxLife = 0.235 + strength * 0.09 + Math.random() * 0.08;
    p.opacity = Math.min(0.9, strength * 0.96);
    p.size = 21 + strength * 11 + Math.random() * 9;
    p.variant = Math.floor(Math.random() * PUFF_VARIANTS);
  }

  private spawn(x: number, y: number, vx: number, vy: number, life: number, color: string, size: number): void {
    if (this.particles.length > 600) return;
    this.particles.push({ x, y, vx, vy, life, maxLife: life, color, size });
  }

  /** Advances particles and shake by `dt` seconds; call once per animation frame. */
  update(dt: number): void {
    const k = dt * 60;
    const drag = Math.pow(0.92, k);
    for (const p of this.puffs) {
      if (p.life > 0) advance(p, dt, k, drag);
    }
    let live = 0;
    for (const p of this.particles) {
      advance(p, dt, k, drag);
      if (p.life > 0) this.particles[live++] = p;
    }
    this.particles.length = live;
    this.shake *= Math.pow(0.0001, dt);
    if (this.shake < 0.05) this.shake = 0;
  }
}

function advance(p: Mote, dt: number, ticks: number, drag: number): void {
  p.x += p.vx * ticks;
  p.y += p.vy * ticks;
  p.vx *= drag;
  p.vy *= drag;
  p.life -= dt;
}
