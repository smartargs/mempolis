import type { Track } from '../../sim/index.ts';
import type { CityTheme } from '../theme/index.ts';
import { drawParticles, drawTrails, drawTyreWake, tyreSprites } from './effects-layer.ts';
import { RoadLayer } from './road-layer.ts';
import type { Backdrop, FrameView, VehiclePainter } from './types.ts';

/** Draws the race onto a full-window canvas, using the host's scenery and vehicles. */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly road: RoadLayer;
  private readonly wake: HTMLCanvasElement[];
  private dpr = 1;
  private readonly night: boolean;
  /** Canvas size in CSS px. */
  width = 0;
  height = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    track: Track,
    theme: CityTheme,
    private readonly backdrop: Backdrop,
    private readonly cars: VehiclePainter,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.night = track.def.time === 'night';
    this.wake = tyreSprites(track.def.surface === 'dirt', this.night);
    this.road = new RoadLayer(track, theme);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** Draws one frame. */
  draw(view: FrameView): void {
    const ctx = this.ctx;
    const s = view.zoom * this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.backdrop.ground;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(
      s,
      0,
      0,
      s,
      this.canvas.width / 2 - view.camX * s + view.shakeX * this.dpr,
      this.canvas.height / 2 - view.camY * s + view.shakeY * this.dpr,
    );

    const halfW = this.canvas.width / 2 / s;
    const halfH = this.canvas.height / 2 / s;
    this.backdrop.draw(ctx, { x0: view.camX - halfW, y0: view.camY - halfH, x1: view.camX + halfW, y1: view.camY + halfH });
    this.road.drawGround(ctx, view.progress, this.night);
    drawTrails(ctx, view.effects, view.tick);
    drawTyreWake(ctx, view.effects, this.wake);
    if (view.ghost) this.cars.drawGhost(ctx, view.ghost);
    this.cars.drawCar(ctx, view.car, view.tick, this.night);
    drawParticles(ctx, view.effects);
  }

  private resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }
}
