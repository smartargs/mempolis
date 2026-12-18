import { PX_PER_METRE, TICK_RATE, formatTime } from '../../sim/index.ts';
import { requireElement } from './dom.ts';

/** Live race time, personal best and road speed. */
export class Hud {
  private readonly timer = requireElement('timer');
  private readonly best = requireElement('best');
  private readonly speed = requireElement('speed');

  /** Shows the build version label. */
  setVersion(text: string): void {
    requireElement('version').textContent = text;
  }

  /** Shows the personal best, or a placeholder when there is none. */
  setBest(finishTicks: number | null): void {
    this.best.textContent = finishTicks === null ? 'PB —' : `PB ${formatTime(finishTicks)}`;
  }

  /** Updates the timer and converts world pixels per tick to kilometres per hour. */
  update(ticks: number, speed: number): void {
    this.timer.textContent = formatTime(ticks);
    const kmh = String(Math.round(speed * TICK_RATE * 3.6 / PX_PER_METRE));
    if (this.speed.textContent !== kmh) this.speed.textContent = kmh;
  }
}
