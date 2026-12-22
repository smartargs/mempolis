import type { GhostChoice } from '../ghost/index.ts';
import { requireElement } from './dom.ts';

/** Callbacks for the on-screen buttons. */
export interface HudButtonHandlers {
  onRestart(): void;
  onMute(): void;
  onGhost(): void;
}

/** The restart, sound and ghost buttons in the top-right corner. */
export class HudButtons {
  private readonly mute = requireElement<HTMLButtonElement>('mute');
  private readonly ghost = requireElement<HTMLButtonElement>('ghost');
  private readonly ghostLabel = requireElement('ghost-label');

  constructor(handlers: HudButtonHandlers, private readonly rival = false) {
    requireElement<HTMLButtonElement>('restart').addEventListener('click', () => handlers.onRestart());
    this.mute.addEventListener('click', () => handlers.onMute());
    this.ghost.addEventListener('click', () => handlers.onGhost());
  }

  /** Shows the sound button as on or off. */
  setMuted(muted: boolean): void {
    this.mute.classList.toggle('off', muted);
  }

  /** Shows which ghost is chosen: the personal best, the author run, or none. */
  setGhostChoice(choice: GhostChoice): void {
    this.ghost.classList.toggle('off', choice === 'off');
    this.ghost.dataset.choice = choice;
    this.ghostLabel.textContent = choice === 'author' ? (this.rival ? 'VS' : 'AU') : choice === 'best' ? 'PB' : 'OFF';
  }
}
