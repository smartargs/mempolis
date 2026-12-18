import type { BackdropView } from './view.ts';

const MARGIN = 300;

/** Keep a transparent strip of track edging around the camera, including the open lanes at crossings. */
export class DirtEdges {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private left = 0;
  private top = 0;

  constructor(private readonly path: Path2D, private readonly width: number, private readonly night: boolean) {
    this.canvas.width = 0;
  }

  draw(ctx: CanvasRenderingContext2D, view: BackdropView): void {
    if (view.x0 < this.left || view.y0 < this.top ||
        view.x1 > this.left + this.canvas.width || view.y1 > this.top + this.canvas.height) this.refresh(view);
    ctx.drawImage(this.canvas, this.left, this.top);
  }

  private refresh(view: BackdropView): void {
    const { ctx, canvas, width, path } = this;
    this.left = Math.floor(view.x0) - MARGIN;
    this.top = Math.floor(view.y0) - MARGIN;
    const w = Math.ceil(view.x1 - view.x0) + 2 * MARGIN;
    const h = Math.ceil(view.y1 - view.y0) + 2 * MARGIN;
    if (canvas.width < w) canvas.width = w;
    if (canvas.height < h) canvas.height = h;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(-this.left, -this.top);
    ctx.lineJoin = 'round';
    const stroke = (width: number, color: string): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    };
    stroke(width + 34, '#35211336');
    stroke(width + 21, '#38241c');
    stroke(width + 15, this.night ? '#ffa43c' : '#f49839');
    ctx.setLineDash([30, 78]);
    stroke(width + 15, '#fff0b0');
    ctx.setLineDash([]);
    stroke(width + 5, '#452819');
    ctx.globalCompositeOperation = 'destination-out';
    stroke(width, '#000');
    ctx.restore();
  }
}
