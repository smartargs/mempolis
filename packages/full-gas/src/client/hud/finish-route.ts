import type { Track } from '../../sim/index.ts';

/** Draw a miniature of the finished lap with the shared start and finish marked. */
export function drawFinishRoute(canvas: HTMLCanvasElement, track: Track): void {
  const { xs, ys } = track;
  let left = xs[0], right = left, top = ys[0], bottom = top;
  for (let i = 1; i < xs.length; i++) {
    left = Math.min(left, xs[i]);
    right = Math.max(right, xs[i]);
    top = Math.min(top, ys[i]);
    bottom = Math.max(bottom, ys[i]);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width, h = canvas.height;
  const scale = Math.min((w - 60) / (right - left || 1), (h - 60) / (bottom - top || 1));
  const x = (i: number) => w / 2 + (xs[i] - (left + right) / 2) * scale;
  const y = (i: number) => h / 2 + (ys[i] - (top + bottom) / 2) * scale;
  const path = new Path2D();
  path.moveTo(x(0), y(0));
  const step = Math.max(1, Math.floor(xs.length / 900));
  for (let i = step; i < xs.length; i += step) path.lineTo(x(i), y(i));
  path.closePath();

  const paint = ctx.createLinearGradient(0, 0, w, h);
  paint.addColorStop(0, '#9dffca');
  paint.addColorStop(0.5, '#00e599');
  paint.addColorStop(1, '#3fd8ff');
  ctx.lineJoin = 'round';
  ctx.strokeStyle = paint;
  ctx.lineWidth = 9;
  ctx.shadowBlur = 20;
  ctx.shadowColor = '#00e59999';
  ctx.stroke(path);
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x(0), y(0), 13, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#082a24';
  ctx.lineWidth = 5;
  ctx.stroke();
}
