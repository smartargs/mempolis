import { PX_PER_METRE, TICK_RATE, formatTime } from '../../sim/index.ts';
import { requireElement } from './dom.ts';

/** Live race time, lap counter, personal best and road speed. */
export class Hud {
  private readonly timer = requireElement('timer');
  private readonly best = requireElement('best');
  private readonly speed = requireElement('speed');
  private readonly lap = requireElement('lap');
  private displayedLap = 0;

  constructor(private readonly laps: number) {}

  /** Shows the build version label. */
  setVersion(text: string): void {
    requireElement('version').textContent = text;
  }

  /** Shows the personal best, or a placeholder when there is none. */
  setBest(finishTicks: number | null): void {
    this.best.textContent = finishTicks === null ? 'PB —' : `PB ${formatTime(finishTicks)}`;
  }

  /** Updates the timer and converts world pixels per tick to kilometres per hour. */
  update(ticks: number, speed: number, lap: number): void {
    if (this.laps > 1 && this.displayedLap !== lap) {
      this.displayedLap = lap;
      this.lap.textContent = 'Lap ' + lap + ' / ' + this.laps;
      const segments = document.createElement('span');
      for (let i = 1; i <= this.laps; i++) {
        const bar = document.createElement('i');
        bar.className = i === lap ? 'current' : i < lap ? 'done' : '';
        segments.append(bar);
      }
      this.lap.append(segments);
    }
    this.timer.textContent = formatTime(ticks);
    const kmh = String(Math.round(speed * TICK_RATE * 3.6 / PX_PER_METRE));
    if (this.speed.textContent !== kmh) this.speed.textContent = kmh;
  }
}
