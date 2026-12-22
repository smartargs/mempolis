import type { Track } from '../../sim/index.ts';
import type { CityTheme } from '../theme/index.ts';
import { CrossingGuides } from './crossing-guides.ts';
import { hexAlpha } from './canvas.ts';

function bloom(ctx: CanvasRenderingContext2D, color: string, radius: number, half: number, opacity: number): void {
  ctx.save();
  ctx.scale(radius, half);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, hexAlpha(color, opacity));
  light.addColorStop(0.52, hexAlpha(color, opacity * 0.62));
  light.addColorStop(0.83, hexAlpha(color, opacity * 0.15));
  light.addColorStop(1, hexAlpha(color, 0));
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/** The shared start/finish stripe on the asphalt. */
export class RoadLayer {
  private readonly guides: CrossingGuides;

  constructor(
    private readonly track: Track,
    private readonly theme: CityTheme,
  ) {
    this.guides = new CrossingGuides(track);
  }

  /** Draws the active crossing and the timing line beneath the cars. */
  drawGround(ctx: CanvasRenderingContext2D, progress: number, night: boolean): void {
    this.guides.draw(ctx, progress, night);
    const length = this.track.length;
    const returning = progress > (this.track.laps - 0.5) * length;
    if (this.track.crossings.length && Math.abs(progress - Math.round(progress / length) * length) > 900) return;
    const line = this.track.finish;
    const color = returning ? this.theme.finish : this.theme.start;
    const half = this.track.halfWidth;
    ctx.save();
    ctx.translate(this.track.startX, this.track.startY);
    ctx.rotate(Math.atan2(line.ty, line.tx));
    bloom(ctx, color, night ? 39 : 24, half, night ? 0.46 : 0.32);
    bloom(ctx, color, 13, half, 0.78);
    const tip = half - 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -tip);
    ctx.lineTo(0, tip);
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#efffff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }
}
