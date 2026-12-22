import { createEvents, createRace, encodeInputs, rulesKey, verifyLap, stepRace, type RaceState, type StepEvents, type Track } from '../../sim/index.ts';
import type { RaceGhost } from '../ghost/index.ts';
import { PoseHistory, type Pose } from '../pose/index.ts';

/** One attempt at a track: the player's race, its recorded inputs and an optional ghost. */
export class RaceSession {
  private current: RaceState;
  private readonly ev = createEvents();
  private readonly history = new PoseHistory();
  private inputs: number[] = [];
  private ghostRun: RaceGhost | null = null;

  constructor(private readonly track: Track) {
    this.current = createRace(track);
    this.history.capture(this.current.car);
  }

  /** The player's race state. Read-only for callers. */
  get race(): Readonly<RaceState> {
    return this.current;
  }

  /** The ghost raced against, if any. */
  get ghost(): RaceGhost | null {
    return this.ghostRun;
  }

  /** Inputs recorded since the start. */
  get recordedInputs(): readonly number[] {
    return this.inputs;
  }

  /** Starts a fresh attempt against `ghost`. */
  reset(ghost: RaceGhost | null): void {
    this.current = createRace(this.track);
    this.history.capture(this.current.car);
    this.inputs = [];
    this.ghostRun = ghost;
    ghost?.reset();
  }

  /** Swaps the ghost mid-race, fast-forwarded to the player's current tick. */
  replaceGhost(ghost: RaceGhost | null): void {
    ghost?.reset();
    for (let i = 0; i < this.current.tick; i++) ghost?.step();
    this.ghostRun = ghost;
  }

  /** Advances the player and the ghost by one tick. Only `record`ed inputs count toward the replay. */
  step(input: number, record: boolean): StepEvents {
    this.history.capture(this.current.car);
    if (record) this.inputs.push(input);
    stepRace(this.current, this.track, input, this.ev);
    this.ghostRun?.step();
    return this.ev;
  }

  /** The player's pose `alpha` (0..1) of the way through the current tick. */
  playerPose(alpha: number): Pose {
    return this.history.interpolate(this.current.car, alpha);
  }

  /** True when the recorded inputs reproduce the live finish time exactly. */
  verifyReplay(): boolean {
    return verifyLap(this.track, {
      rules: rulesKey(this.track),
      finishTicks: this.current.finishTicks,
      inputs: encodeInputs(this.inputs),
    });
  }
}
