import { expect, it } from 'vitest';
import { Effects, TRAIL_LIFE_TICKS } from '../../src/client/effects/index.ts';
import { createCar, createEvents } from '../../src/sim/index.ts';

it('throws dust from both rear tyres on dirt and only smokes on asphalt when losing grip', () => {
  const car = createCar(0, 0, 0);
  const events = createEvents();
  const asphalt = new Effects(false);
  const dirt = new Effects(false, true);
  dirt.onTick(car, events, 0);
  expect(dirt.puffs).toHaveLength(0);
  car.vx = 10;
  for (const tick of [3, 4]) {
    asphalt.onTick(car, events, tick);
    dirt.onTick(car, events, tick);
  }
  expect(asphalt.puffs).toHaveLength(0);
  expect(dirt.puffs).toHaveLength(2);
  expect(dirt.puffs.every(p => p.x < car.x)).toBe(true);
  expect(dirt.puffs[0].y * dirt.puffs[1].y).toBeLessThan(0);
  car.vy = 4;
  asphalt.onTick(car, events, 6);
  expect(asphalt.puffs).toHaveLength(1);
  expect(asphalt.trails[0]).toMatchObject({ lx: -15, ly: -9, rx: -15, ry: 9 });
});

it('reuses a bounded pool during long slides and clears the wake between races', () => {
  const effects = new Effects(false, true);
  const car = { ...createCar(0, 0, 0), vx: 8, vy: 4 };
  const events = createEvents();
  const run = (start: number) => {
    for (let tick = start; tick < start + 300; tick++) {
      car.x += car.vx;
      car.y += car.vy;
      events.overheat = tick % 120 === 0;
      effects.onTick(car, events, tick);
      effects.update(1 / 60);
    }
  };
  run(0);
  const slots = new Set(effects.puffs);
  expect(slots.size).toBeLessThanOrEqual(26);
  run(300);
  expect(effects.puffs.every(p => slots.has(p))).toBe(true);
  expect(effects.trails).toHaveLength(TRAIL_LIFE_TICKS + 1);
  effects.update(1);
  expect(effects.puffs.every(p => p.life <= 0)).toBe(true);
  effects.reset();
  expect(effects.puffs).toHaveLength(0);
  expect(effects.trails).toHaveLength(0);
});

it('keeps tyre marks with reduced motion but skips smoke, dirt and overheat bursts', () => {
  const car = { ...createCar(0, 0, 0), vx: 8, braking: true };
  const events = { ...createEvents(), overheat: true };
  for (const dirt of [false, true]) {
    const effects = new Effects(true, dirt);
    effects.onTick(car, events, 3);
    expect(effects.trails).toHaveLength(1);
    expect(effects.puffs).toHaveLength(0);
    expect(effects.particles).toHaveLength(0);
  }
});
