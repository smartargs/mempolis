import type { Track } from '../../sim/index.ts';
import type { Backdrop, BackdropView } from './index.ts';
import { DirtEdges } from './dirt.ts';

function tile(side: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasPattern {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  return ctx.createPattern(canvas, 'repeat')!;
}

function surface(night: boolean, dirt: boolean): CanvasPattern {
  return tile(256, ctx => {
    ctx.fillStyle = dirt ? (night ? '#855d48' : '#bc8663') : (night ? '#222d40' : '#555f67');
    ctx.fillRect(0, 0, 256, 256);
    let seed = 814;
    const random = (): number => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 7200; i++) {
      ctx.fillStyle = i % 2 ? '#f6ffff0c' : '#0007161c';
      ctx.fillRect(random() * 256, random() * 256, random() * 3, 1);
    }
    if (dirt) {
      for (let i = 0; i < 460; i++) {
        ctx.fillStyle = i % 2 ? '#f5cb973d' : '#48241e40';
        ctx.fillRect(random() * 256, random() * 256, random() * 5 + 1, random() * 3 + 1);
      }
      return;
    }
    ctx.fillStyle = '#050a1522';
    ctx.fillRect(0, 0, 1, 256);
    ctx.fillRect(0, 0, 256, 1);
  });
}

function apron(night: boolean): CanvasPattern {
  return tile(192, ctx => {
    ctx.fillStyle = night ? '#0d1926' : '#71858a';
    ctx.fillRect(0, 0, 192, 192);
    ctx.fillStyle = night ? '#152635' : '#809599';
    ctx.fillRect(0, 0, 192, 2);
    ctx.fillRect(0, 0, 2, 192);
    ctx.fillStyle = night ? '#305264' : '#9eb6b7';
    ctx.fillRect(0, 0, 10, 2);
    ctx.fillRect(0, 0, 2, 10);
    ctx.fillRect(184, 0, 8, 2);
    ctx.fillRect(0, 184, 2, 8);
  });
}

/** Tiled asphalt or gravel with track edges traced along the simulation's closed centreline. */
export class Asphalt implements Backdrop {
  readonly ground: string;
  private readonly path = new Path2D();
  private readonly base: CanvasPattern | Backdrop;
  private readonly road: CanvasPattern | DirtEdges;
  private readonly width: number;
  private readonly rim: string;

  constructor(track: Track, terrain?: Backdrop) {
    const night = track.def.time === 'night';
    const dirt = track.def.surface === 'dirt';
    this.ground = terrain?.ground ?? (night ? '#0d1926' : '#71858a');
    this.width = track.def.width;
    this.rim = night ? '#29efc4' : '#ff642f';
    this.base = terrain ?? (dirt ? surface(night, true) : apron(night));
    this.path.moveTo(track.xs[0], track.ys[0]);
    for (let i = 1; i < track.xs.length; i++) this.path.lineTo(track.xs[i], track.ys[i]);
    this.path.closePath();
    this.road = dirt ? new DirtEdges(this.path, this.width, night) : surface(night, false);
  }

  draw(ctx: CanvasRenderingContext2D, view: BackdropView): void {
    ctx.save();
    if ('draw' in this.base) this.base.draw(ctx, view);
    else {
      ctx.fillStyle = this.base;
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    }
    if (this.road instanceof DirtEdges) {
      this.road.draw(ctx, view);
      ctx.restore();
      return;
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    const stripe = (width: number, color: string | CanvasPattern, dash: number[] = []): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.stroke(this.path);
    };
    const w = this.width;
    stripe(w + 104, '#07122288');
    stripe(w + 96, '#314558');
    stripe(w + 84, '#142333');
    stripe(w + 77, '#203347');
    stripe(w + 70, '#080f1c');
    stripe(w + 54, '#334356');
    stripe(w + 48, '#1b293b');
    stripe(w + 29, '#060e1b');
    stripe(w + 22, '#dbe6f5');
    stripe(w + 22, this.rim, [34, 34]);
    stripe(w + 4, '#091020');
    stripe(w, this.road);
    stripe(w - 12, '#d8e4ef90');
    stripe(w - 16, this.road);
    stripe(2, '#fff3c780', [30, 30]);
    ctx.restore();
  }
}
