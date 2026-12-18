import { describe, expect, it } from 'vitest';
import {
  ANGLE_UNITS,
  INPUT_BRAKE,
  INPUT_RIGHT,
  NEON_DISTRICT,
  PHYSICS,
  buildTrack,
  cosA,
  createEvents,
  createRace,
  sinA,
  stepRace,
} from '../../src/sim/index.ts';
import { OPEN, drive } from '../support/drive.ts';

const SIX_DEGREES = ANGLE_UNITS / 64;
const FORTY_FIVE_DEGREES = ANGLE_UNITS / 8;
const STRAIGHT_AT_WALL = ANGLE_UNITS / 4;

describe('handling', () => {
  it('launches quickly to 80% and needs a long straight to reach the cap', () => {
    const speed = (ticks: number) => drive(() => 0, ticks).race.car.vx;
    expect(speed(120)).toBeCloseTo(PHYSICS.maxSpeed * 0.8, 1);
    expect(speed(240)).toBeGreaterThan(PHYSICS.cruiseSpeed);
    expect(speed(320)).toBeLessThan(PHYSICS.maxSpeed);
    expect(speed(600)).toBe(PHYSICS.maxSpeed);
  });

  it('has less launch, braking and lateral grip on dirt, with the same speed limit', () => {
    const observe = (surface: 'city' | 'dirt') => {
      const track = buildTrack({ ...OPEN, surface });
      const step = (vx: number, vy: number, input: number) => {
        const race = createRace(track);
        Object.assign(race.car, { heading: 0, vx, vy });
        stepRace(race, track, input, createEvents());
        return race.car;
      };
      return {
        launch: step(0, 0, 0).vx,
        braking: step(8, 0, INPUT_BRAKE).vx,
        lateral: step(8, 1, 0).vy,
        limit: drive(() => 0, 700, track.def).race.car.vx,
      };
    };
    const city = observe('city'), dirt = observe('dirt');
    expect(dirt.launch).toBeLessThan(city.launch);
    expect(dirt.braking).toBeGreaterThan(city.braking);
    expect(dirt.lateral).toBeGreaterThan(city.lateral);
    expect(dirt.limit).toBeCloseTo(city.limit, 8);
  });

  it('loses high speed progressively when cornering', () => {
    const speed = (ticks: number) => {
      const { car } = drive(i => i < 430 ? 0 : INPUT_RIGHT, ticks).race;
      return Math.hypot(car.vx, car.vy);
    };
    expect(speed(431)).toBeLessThanOrEqual(PHYSICS.maxSpeed + 1e-10);
    expect(speed(431)).toBeGreaterThan(PHYSICS.cruiseSpeed);
    expect(speed(450)).toBeLessThan(speed(431));
  });

  it('enters a drift after holding a direction', () => {
    const { race } = drive((i) => (i < 120 ? 0 : INPUT_RIGHT), 120 + PHYSICS.driftEntryTicks);
    expect(race.car.drifting).toBe(true);
  });

  it.skipIf(PHYSICS.boostEnabled)('gives no boost on release while boosts are disabled', () => {
    const hold = PHYSICS.driftEntryTicks + PHYSICS.tier2Ticks + 2;
    const { race, events } = drive((i) => (i >= 120 && i < 120 + hold ? INPUT_RIGHT : 0), 120 + hold + 1);
    expect(events.some((e) => e.boost > 0 || e.tierUp > 0)).toBe(false);
    expect(race.car.boostTicks).toBe(0);
  });

  it.skipIf(!PHYSICS.boostEnabled)('boosts when releasing a charged drift', () => {
    const hold = PHYSICS.driftEntryTicks + PHYSICS.tier1Ticks + 2;
    const { race, events } = drive((i) => (i >= 120 && i < 120 + hold ? INPUT_RIGHT : 0), 120 + hold + 1);
    expect(events.at(-1)!.boost).toBe(1);
    expect(race.car.boostTicks).toBeGreaterThan(0);
  });

  it('gives no boost for an uncharged drift', () => {
    const hold = PHYSICS.driftEntryTicks + 5;
    const { events } = drive((i) => (i >= 120 && i < 120 + hold ? INPUT_RIGHT : 0), 120 + hold + 1);
    expect(events.some((e) => e.boost > 0)).toBe(false);
  });

  it('cancels the drift charge when braking', () => {
    const hold = PHYSICS.driftEntryTicks + PHYSICS.tier1Ticks + 2;
    const { race } = drive(
      (i) => (i < 120 ? 0 : i < 120 + hold ? INPUT_RIGHT : INPUT_BRAKE),
      120 + hold + 1,
    );
    expect(race.car.drifting).toBe(false);
    expect(race.car.boostTicks).toBe(0);
  });

  it('loses grip and speed when a drift is held too long', () => {
    const { race, events } = drive(
      (i) => (i < 120 ? 0 : INPUT_RIGHT),
      120 + PHYSICS.driftEntryTicks + PHYSICS.overheatTicks + 2,
    );
    expect(events.some((e) => e.overheat)).toBe(true);
    expect(race.car.slipTicks).toBeGreaterThan(0);
    expect(Math.hypot(race.car.vx, race.car.vy)).toBeLessThan(PHYSICS.driftSpeed);
  });

  it('scrapes speed and breaks the drift on wall contact', () => {
    const { race, events } = drive((i) => (i < 60 ? 0 : INPUT_RIGHT), 160, NEON_DISTRICT);
    expect(events.some((e) => e.wallHit)).toBe(true);
    expect(race.car.wallContact || events.some((e) => e.driftCancelled)).toBe(true);
  });

  it('builds steering lock up over several ticks instead of snapping', () => {
    const { race } = drive((i) => (i < 120 ? 0 : INPUT_RIGHT), 121);
    expect(race.car.steerLock).toBeCloseTo(PHYSICS.steerRampUp, 10);
    const held = drive((i) => (i < 120 ? 0 : INPUT_RIGHT), 140);
    expect(held.race.car.steerLock).toBe(1);
    const released = drive((i) => (i < 120 ? 0 : i < 140 ? INPUT_RIGHT : 0), 160);
    expect(released.race.car.steerLock).toBe(0);
  });

  it('turns tighter in a drift than on grip at the same entry speed', () => {
    const turnTicks = 40;
    const grip = drive(
      (i) => (i < 120 ? 0 : (i - 120) % PHYSICS.driftEntryTicks === PHYSICS.driftEntryTicks - 1 ? 0 : INPUT_RIGHT),
      120 + turnTicks,
    );
    const drift = drive((i) => (i < 120 ? 0 : INPUT_RIGHT), 120 + turnTicks);
    expect(drift.race.car.drifting).toBe(true);
    const dir = (c: { vx: number; vy: number }) => Math.atan2(c.vy, c.vx);
    expect(dir(drift.race.car)).toBeGreaterThan(dir(grip.race.car));
  });

  it('costs much more speed hitting a wall at an angle than grazing it', () => {
    const hit = (heading: number) => {
      const t = buildTrack(OPEN);
      const race = createRace(t);
      const ev = createEvents();
      const edge = OPEN.width / 2 - PHYSICS.carRadius - 1;
      race.car.y = edge;
      race.car.heading = heading;
      race.car.vx = cosA(heading) * PHYSICS.cruiseSpeed;
      race.car.vy = sinA(heading) * PHYSICS.cruiseSpeed;
      stepRace(race, t, 0, ev);
      return Math.hypot(race.car.vx, race.car.vy);
    };
    const graze = hit(SIX_DEGREES);
    const steep = hit(FORTY_FIVE_DEGREES);
    expect(graze).toBeGreaterThan(PHYSICS.cruiseSpeed * 0.75);
    expect(steep).toBeLessThan(PHYSICS.cruiseSpeed * 0.3);
  });

  it('does not pin the car after a head-on wall hit', () => {
    const t = buildTrack(OPEN);
    const race = createRace(t);
    const ev = createEvents();
    const heading = STRAIGHT_AT_WALL;
    race.car.y = OPEN.width / 2 - PHYSICS.carRadius - 20;
    race.car.heading = heading;
    race.car.vx = cosA(heading) * PHYSICS.cruiseSpeed;
    race.car.vy = sinA(heading) * PHYSICS.cruiseSpeed;
    let lastContact = -1;
    for (let i = 0; i < 120; i++) {
      stepRace(race, t, 0, ev);
      if (ev.wallHit) lastContact = i;
    }
    expect(lastContact).toBeGreaterThanOrEqual(0);
    expect(lastContact).toBeLessThan(40);
    expect(Math.hypot(race.car.vx, race.car.vy)).toBeGreaterThan(PHYSICS.cruiseSpeed * 0.5);
  });

  it('keeps weaving on a straight slower than driving straight', () => {
    const straight = drive(() => 0, 600);
    const weave = drive((i) => (i < 60 ? 0 : Math.floor(i / 8) % 2 === 0 ? INPUT_RIGHT : 1), 600);
    expect(weave.race.car.x).toBeLessThan(straight.race.car.x);
  });
});
