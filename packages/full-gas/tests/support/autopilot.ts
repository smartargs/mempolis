import { referenceInput, referenceRun } from '../../src/reference-driver.ts';
import { createEvents, createRace, INPUT_BRAKE, stepRace, type RaceState, type Track } from '../../src/sim/index.ts';

const MAX_TICKS = 60 * 120;

/** Crude pure-pursuit driver for tests: proves the course can be finished with the real controls. */
export function autopilotInput(track: Track, race: RaceState, brakeAngle = 0.75): number {
  return referenceInput(track, race, { brakeAngle });
}

/** Drives a whole run with {@link autopilotInput}; returns the race and the recorded inputs. */
export function autopilotRun(track: Track): { race: RaceState; inputs: number[] } {
  return referenceRun(track, MAX_TICKS);
}

/** A second driver with its own line and slower reactions, whose inputs differ from the autopilot's like another person's. */
export function rivalRun(track: Track): { race: RaceState; inputs: number[] } {
  return referenceRun(track, MAX_TICKS, { lookAhead: 170, reaction: 6 });
}

/** A driver that brakes whenever the car moves faster than a crawl. */
export function crawlRun(track: Track): { race: RaceState; inputs: number[] } {
  const race = createRace(track);
  const events = createEvents();
  const inputs: number[] = [];
  while (!race.finished && race.tick < MAX_TICKS) {
    const input = Math.hypot(race.car.vx, race.car.vy) > 4 ? INPUT_BRAKE : autopilotInput(track, race);
    inputs.push(input);
    stepRace(race, track, input, events);
  }
  return { race, inputs };
}
