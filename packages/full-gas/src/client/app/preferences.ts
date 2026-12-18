import { loadFlag, loadText, saveFlag, saveText } from '../storage/index.ts';
import { parseGhostChoice, type GhostChoice } from '../ghost/index.ts';

/** Player settings that persist between visits. */
export class Preferences {
  private soundMuted = loadFlag('muted', false);
  private ghost: GhostChoice = parseGhostChoice(loadText('ghostChoice')) ?? (loadFlag('ghost', true) ? 'best' : 'off');

  /** Whether sound is muted. */
  get muted(): boolean {
    return this.soundMuted;
  }

  /** Which ghost to race against. */
  get ghostChoice(): GhostChoice {
    return this.ghost;
  }

  /** Flips and persists the mute setting; returns the new value. */
  toggleMuted(): boolean {
    this.soundMuted = !this.soundMuted;
    saveFlag('muted', this.soundMuted);
    return this.soundMuted;
  }

  /** Set the ghost choice, optionally just for the current race. */
  setGhostChoice(choice: GhostChoice, persist = true): void {
    this.ghost = choice;
    if (persist) saveText('ghostChoice', choice);
  }
}
