import { PUFF_VARIANTS, TRAIL_LIFE_TICKS } from '../effects/index.ts';
import { COLORS } from '../theme/index.ts';
import { hexAlpha } from './canvas.ts';
import type { EffectsView } from './types.ts';

const HIGHLIGHT_TICKS = 45;

/** Stroke both tyres together in short, continuous paths so alpha never doubles at each sample. */
export function drawTrails(ctx: CanvasRenderingContext2D, { trails, dirt }: EffectsView, tick: number): void {
  if (trails.length < 2) return;
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (let start = 0; start + 1 < trails.length;) {
    const first = trails[start];
    const next = trails[start + 1];
    if (next.born !== first.born + 1) {
      start++;
      continue;
    }
    // Keep fade boundaries fixed on the road, and preserve the drift warning colours.
    let end = start + 1;
    while (end + 1 < trails.length && trails[end].born % 10 !== 0 &&
      trails[end + 1].born === trails[end].born + 1 && trails[end + 1].color === next.color) end++;
    ctx.beginPath();
    ctx.moveTo(first.lx, first.ly);
    for (let i = start + 1; i <= end; i++) ctx.lineTo(trails[i].lx, trails[i].ly);
    ctx.moveTo(first.rx, first.ry);
    for (let i = start + 1; i <= end; i++) ctx.lineTo(trails[i].rx, trails[i].ry);
    const last = trails[end];
    const age = tick - (first.born + last.born) / 2;
    const fade = 1 - age / TRAIL_LIFE_TICKS;
    ctx.lineWidth = dirt ? 5 : 4;
    ctx.strokeStyle = dirt ? '#532719' : '#040916';
    ctx.globalAlpha = fade * (dirt ? 0.48 : 0.66);
    ctx.stroke();
    const heat = 1 - (tick - last.born) / HIGHLIGHT_TICKS;
    if (heat > 0) {
      const tint = dirt && next.color === COLORS.trail ? '#ffc482' : next.color;
      const glow = ctx.createLinearGradient(first.lx, first.ly, last.lx, last.ly);
      glow.addColorStop(0, hexAlpha(tint, Math.max(0, 1 - (tick - first.born) / HIGHLIGHT_TICKS)));
      glow.addColorStop(1, hexAlpha(tint, heat));
      ctx.lineWidth = 2;
      ctx.strokeStyle = glow;
      ctx.globalAlpha = dirt ? 0.42 : 0.82;
      ctx.stroke();
    }
    start = end;
  }
  ctx.restore();
}

/** Bake the soft edges, highlights and loose grit once for this surface. */
export function tyreSprites(dirt: boolean, night: boolean): HTMLCanvasElement[] {
  const shade = dirt ? '#75391e' : '#556583';
  const light = dirt ? (night ? '#ffd49b' : '#ffe3b0') : (night ? '#b2c8e3' : '#edf4fb');
  return Array.from({ length: PUFF_VARIANTS }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const wisp = (x: number, y: number, radius: number, color: string, alpha: number) => {
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, color);
      gradient.addColorStop(0.52, color + '88');
      gradient.addColorStop(1, color + '00');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    };
    wisp(32, 35, 29, shade, 0.48);
    wisp(32, 30, 29, light, 0.66);
    for (let i = 0; i < 7; i++) {
      wisp(17 + Math.random() * 30, 16 + Math.random() * 30, 7 + Math.random() * 9, light, 0.4);
    }
    if (dirt) {
      ctx.globalAlpha = 0.9;
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? '#6d361f' : '#ffebbd';
        ctx.fillRect(4 + Math.random() * 54, 4 + Math.random() * 54, 1 + Math.random() * 2, 1.6);
      }
    }
    return canvas;
  });
}

/** Leave the car and its lights clear as the wake expands and settles. */
export function drawTyreWake(ctx: CanvasRenderingContext2D, effects: EffectsView, sprites: HTMLCanvasElement[]): void {
  for (const p of effects.puffs) {
    if (p.life <= 0) continue;
    const remaining = p.life / p.maxLife;
    const size = p.size * (2 - remaining * remaining);
    ctx.globalAlpha = p.opacity * remaining;
    ctx.drawImage(sprites[p.variant], p.x - size / 2, p.y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
}

/** Draws sparks as additive light. */
export function drawParticles(ctx: CanvasRenderingContext2D, effects: EffectsView): void {
  if (!effects.particles.length) return;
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
