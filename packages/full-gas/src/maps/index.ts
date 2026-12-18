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

/** Draw both edges on a transparent map layer, leaving the terrain visible through the entire course. */
export function dirtMap(ctx: Context, path: Path2D, width: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  stroke(ctx, path, width * 1.65, '#261815');
  stroke(ctx, path, width * 1.40, '#ffbe5a');
  stroke(ctx, path, width * 1.03, '#392423');
  cutLane(ctx, path, width * 0.81);
  ctx.restore();
}
