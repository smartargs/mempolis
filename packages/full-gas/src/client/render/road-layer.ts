import type { Track } from '../../sim/index.ts';
import type { CityTheme } from '../theme/index.ts';
import { CrossingGuides } from './crossing-guides.ts';
import { hexAlpha } from './canvas.ts';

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
    ctx.translate((line.ax + line.bx) / 2, (line.ay + line.by) / 2);
    ctx.rotate(Math.atan2(line.ty, line.tx));
    ctx.fillStyle = '#041020da';
    ctx.fillRect(-6, -half, 12, 2 * half);

    const spread = night ? 32 : 16;
    const glow = ctx.createLinearGradient(-spread, 0, spread, 0);
    glow.addColorStop(0, hexAlpha(color, 0));
    glow.addColorStop(0.5, hexAlpha(color, night ? 0.52 : 0.32));
    glow.addColorStop(1, hexAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(-spread, -half, 2 * spread, 2 * half);

    ctx.fillStyle = color;
    ctx.fillRect(-3.5, -half, 7, 2 * half);
    ctx.fillStyle = '#efffff';
    ctx.fillRect(-1, -half, 2, 2 * half);
    ctx.restore();
  }
}
