import { formatTime, type Track } from '../../sim/index.ts';
import { requireElement } from './dom.ts';
import type { LapChallenge } from '../../challenge.ts';
import { challengeResult, finishGap } from './finish.ts';
import { drawFinishRoute } from './finish-route.ts';

const GO_VISIBLE_MS = 500;

/** The result of a finished run, as shown on the finish screen. */
export interface FinishSummary {
  finishTicks: number;
  /** The personal best before this run, or null for a first finish. */
  previousBestTicks: number | null;
}

/** Full-screen panels: title, countdown and finish. */
export class Overlays {
  private readonly title = requireElement('title');
  private readonly countdown = requireElement('countdown');
  private readonly finish = requireElement('finish');
  private readonly finishTime = requireElement('finish-time');
  private readonly finishDelta = requireElement('finish-delta');

  constructor(track: Track, onStart: () => void, onRetry: () => void, homeUrl: string, private readonly challenge?: LapChallenge) {
    if (challenge) {
      const label = requireElement('start-label');
      label.classList.add('start-challenge');
      label.textContent = `Beat ${challenge.driver} · ${formatTime(challenge.finishTicks)} s`;
    }
    requireElement('track-name').textContent = track.def.name;
    requireElement('finish-track').textContent = track.def.name;
    drawFinishRoute(requireElement<HTMLCanvasElement>('finish-route'), track);
    requireElement<HTMLAnchorElement>('finish-home').href = homeUrl;
    requireElement<HTMLButtonElement>('race-again').addEventListener('click', onRetry);
    requireElement<HTMLButtonElement>('start').addEventListener('click', onStart);
  }

  /** Hides every overlay, for racing. */
  hideAll(): void {
    this.title.classList.add('hidden');
    this.countdown.classList.add('hidden');
    this.finish.classList.add('hidden');
  }

  /** Shows a countdown number. */
  showCountdown(text: string): void {
    this.title.classList.add('hidden');
    this.countdown.textContent = text;
    this.countdown.classList.remove('hidden');
  }

  /** Shows "GO" briefly. */
  flashGo(): void {
    this.showCountdown('GO');
    setTimeout(() => {
      if (this.countdown.textContent === 'GO') this.countdown.classList.add('hidden');
    }, GO_VISIBLE_MS);
  }

  /** Shows the finish screen for a run. */
  showFinish({ finishTicks, previousBestTicks }: FinishSummary): void {
    this.finishTime.textContent = formatTime(finishTicks);
    const gap = this.challenge ? challengeResult(finishTicks, this.challenge) : finishGap(finishTicks, previousBestTicks);
    this.finishDelta.textContent = gap.text;
    this.finishDelta.dataset.trend = gap.trend;
    this.finish.classList.remove('hidden');
  }
}
