import { pointAt, type Crossing, type Track } from '../../sim/index.ts';

interface Guide {
  at: number;
  reach: number;
  road: Path2D;
  edges: Path2D;
  arrows: Path2D;
}

function guide(track: Track, crossing: Crossing): Guide {
  const { at, sine } = crossing;
  const half = track.halfWidth;
  const reach = half * (2 / sine + 1.4);
  const road = new Path2D(), edges = new Path2D(), arrows = new Path2D();
  const steps = Math.ceil(2 * reach / 12);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= steps; i++) {
      const p = pointAt(track, at - reach + i * 2 * reach / steps);
      const offset = side * (half - 3);
      const x = p.x - p.ty * offset, y = p.y + p.tx * offset;
      if (!i) edges.moveTo(x, y);
      else edges.lineTo(x, y);
      if (side === 1) {
        if (!i) road.moveTo(p.x, p.y);
        else road.lineTo(p.x, p.y);
      }
    }
  }
  for (const k of [-2, -1, 0, 1, 2]) {
    const p = pointAt(track, at + k * reach * 0.39);
    const w = half * 0.32;
    const dx = p.tx * w, dy = p.ty * w;
    arrows.moveTo(p.x - dx * 0.4 + dy, p.y - dy * 0.4 - dx);
    arrows.lineTo(p.x + dx * 0.4, p.y + dy * 0.4);
    arrows.lineTo(p.x - dx * 0.4 - dy, p.y - dy * 0.4 + dx);
  }
  return { at, reach, road, edges, arrows };
}

/** Illuminate only the current approach and exit of a crossing, including the second pass. */
export class CrossingGuides {
  private readonly guides: Guide[];

  constructor(private readonly track: Track) {
    this.guides = track.crossings.map(crossing => guide(track, crossing));
  }

  /** Paint route rails and forward chevrons on the asphalt, fading beyond each junction. */
  draw(ctx: CanvasRenderingContext2D, progress: number, night: boolean): void {
    const { length, halfWidth } = this.track;
    const s = ((progress % length) + length) % length;
    for (const g of this.guides) {
      const distance = Math.min(Math.abs(s - g.at), length - Math.abs(s - g.at));
      const alpha = Math.min(1, (g.reach + 520 - distance) / 210);
      if (alpha <= 0) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'butt';
      const stroke = (path: Path2D, width: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke(path);
      };
      if (this.track.def.surface !== 'dirt') stroke(g.road, halfWidth * 2, night ? '#00c6ed20' : '#083b5488');
      stroke(g.edges, 14, '#081929');
      stroke(g.edges, 8, '#03cbea');
      stroke(g.edges, 3, '#b8ffff');
      stroke(g.arrows, 17, '#062637');
      stroke(g.arrows, 11, '#02e6ff');
      stroke(g.arrows, 4, '#e1ffff');
      ctx.restore();
    }
  }
}
