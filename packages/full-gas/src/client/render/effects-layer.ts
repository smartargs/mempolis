import { TRAIL_LIFE_TICKS } from '../effects/index.ts';
import { COLORS } from '../theme/index.ts';
import type { EffectsView } from './types.ts';

/** Draws tyre trails, fading with age. */
export function drawTrails(ctx: CanvasRenderingContext2D, effects: EffectsView, tick: number): void {
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  for (const seg of effects.trails) {
    const a = 1 - (tick - seg.born) / TRAIL_LIFE_TICKS;
    if (a <= 0) continue;
    ctx.globalAlpha = a * (seg.color === COLORS.trail ? 0.35 : 0.75);
    ctx.strokeStyle = seg.color;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Draws particles as additive light. */
export function drawParticles(ctx: CanvasRenderingContext2D, effects: EffectsView): void {
  ctx.globalCompositeOperation = 'lighter';
  for (const p of effects.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
