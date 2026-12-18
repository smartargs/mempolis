import type { CarView, GhostView, Pose, VehiclePainter } from '@mempolis/full-gas-engine/client';

function body(ctx: CanvasRenderingContext2D, pose: Pose, color: string, braking: boolean, night: boolean): void {
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  function rect(x: number, y: number, width: number, height: number, fill: string, r = 0): void {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
    ctx.fill();
  }
  if (night) {
    const light = ctx.createLinearGradient(22, 0, 180, 0);
    light.addColorStop(0, '#d7faff50');
    light.addColorStop(1, '#d7faff00');
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(20, -9);
    ctx.lineTo(180, -50);
    ctx.lineTo(180, 50);
    ctx.lineTo(20, 9);
    ctx.fill();
  }
  rect(-26, -11, 51, 26, '#000919a0', 7);
  for (const x of [-19, 10]) {
    rect(x, -13, 11, 26, '#070b15', 2);
    rect(x + 2, -13, 7, 26, '#262d40', 1);
  }
  ctx.shadowBlur = 12;
  ctx.shadowColor = color;
  rect(-23, -11, 47, 22, color, 5);
  ctx.shadowBlur = 0;
  rect(-20, -8, 39, 16, '#ebf5ff', 3);
  rect(-21, -3, 44, 6, '#14223a');
  rect(-14, -9, 25, 18, '#091529', 4);
  rect(4, -7, 5, 14, '#40758a', 2);
  rect(-10, -8, 13, 16, color, 2);
  rect(-10, -2, 13, 4, '#12223c');
  rect(-24, -12, 4, 24, '#0f1520', 1);
  rect(-24, -10, 1, 20, color);
  for (const y of [-9, 4]) {
    rect(21, y, 3, 5, '#ffffff');
    ctx.shadowColor = '#ff2b49';
    ctx.shadowBlur = braking ? 14 : 4;
    rect(-23, y, 3, 5, braking ? '#ff99a3' : '#ff3450');
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

/** A simple two-tone coupe for the demo, with translucent rival cars. */
export const cars: VehiclePainter = {
  drawCar(ctx: CanvasRenderingContext2D, car: CarView, _tick: number, night: boolean): void {
    body(ctx, car, car.glow ?? '#00efb0', car.braking, night);
  },
  drawGhost(ctx: CanvasRenderingContext2D, ghost: GhostView): void {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.62;
    body(ctx, ghost, ghost.author ? '#ffa344' : '#c897ff', false, false);
    ctx.restore();
  },
};
