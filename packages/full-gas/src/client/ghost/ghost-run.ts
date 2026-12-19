import { createEvents, createRace, runReplay, stepRace, type RaceState, type Track } from '../../sim/index.ts';
import { PoseHistory, type Pose } from '../pose/index.ts';

/** A recorded run re-simulated tick by tick alongside the player. */
export class GhostRun {
  private race: RaceState;
  private readonly events = createEvents();
  private readonly history = new PoseHistory();

  private constructor(
    private readonly track: Track,
    private readonly inputs: Uint8Array,
    readonly finishTicks: number,
  ) {
    this.race = createRace(track);
    this.history.capture(this.race.car);
  }

  /** Builds a ghost from recorded inputs, or null when they no longer reproduce `finishTicks`. */
  static fromRecording(track: Track, inputs: Uint8Array, finishTicks: number): GhostRun | null {
    const check = runReplay(track, inputs);
    if (!check.finished || check.finishTicks !== finishTicks) return null;
    return new GhostRun(track, inputs, check.finishTicks);
  }

  /** Returns the ghost to the start line. */
  reset(): void {
    this.race = createRace(this.track);
    this.history.capture(this.race.car);
  }

  /** Advances the ghost by one tick; it coasts once its recording ends. */
  step(): void {
    this.history.capture(this.race.car);
    const tick = this.race.tick;
    stepRace(this.race, this.track, tick < this.inputs.length ? this.inputs[tick] : 0, this.events);
  }

  /** The ghost's pose `alpha` (0..1) of the way through the current tick. */
  pose(alpha: number): Pose {
    return this.history.interpolate(this.race.car, alpha);
  }
}
