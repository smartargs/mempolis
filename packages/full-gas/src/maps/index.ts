import { pointAt, type Track } from '../sim/track/index.ts';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function stroke(ctx: Context, path: Path2D, width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function cutLane(ctx: Context, path: Path2D, width: number): void {
  ctx.globalCompositeOperation = 'destination-out';
  stroke(ctx, path, width, '#000');
}

/** Draw the edges of a dirt track and return the width of the transparent driving lane. */
export function dirtMap(ctx: Context, path: Path2D, width: number): number {
  const lane = width * 0.81;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  stroke(ctx, path, width * 1.65, '#261815');
  stroke(ctx, path, width * 1.40, '#ffbe5a');
  stroke(ctx, path, width * 1.03, '#392423');
  cutLane(ctx, path, lane);
  ctx.restore();
  return lane;
}

/** Paint the green timing light across the road, following the lane edges even on a bend. */
export function startLight(ctx: Context, path: Path2D, track: Track, lane: number, x = track.startX, y = track.startY): void {
  const before = pointAt(track, -track.halfWidth / 4);
  const after = pointAt(track, track.halfWidth / 4);
  const heading = Math.atan2(after.y - before.y, after.x - before.x);
  const dx = Math.cos(heading) * lane / 2, dy = Math.sin(heading) * lane / 2;
  const { a, b } = ctx.getTransform();
  const lanePixels = lane * Math.hypot(a, b);
  const stripe = Math.min(0.22, Math.max(0.08, 2.5 / lanePixels));
  const light = ctx.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
  for (const side of [-1, 1]) {
    light.addColorStop(0.5 + side * 0.5, '#00e59900');
    light.addColorStop(0.5 + side * (stripe + 0.04), '#00e59985');
    light.addColorStop(0.5 + side * (stripe + 0.01), '#063730');
    light.addColorStop(0.5 + side * stripe, '#00e599');
    light.addColorStop(0.5 + side * stripe * 0.45, '#efffff');
  }
  ctx.save();
  const area = new Path2D();
  area.arc(x, y, lane * 0.8, 0, 2 * Math.PI);
  ctx.clip(area);
  ctx.setLineDash([]);
  ctx.strokeStyle = light;
  ctx.lineWidth = lane;
  ctx.stroke(path);
  ctx.restore();
}
