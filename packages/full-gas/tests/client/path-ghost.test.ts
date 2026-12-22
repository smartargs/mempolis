import { expect, it } from 'vitest';
import { PathGhost } from '../../src/client/ghost/index.ts';

it('plays a racing line on the simulation clock, interpolates across north and resets', () => {
  const ghost = new PathGhost({ finishTicks: 5.5, samples: [0, 0, 255, 40, 4, 1, 60, 6, 3] });
  const start = ghost.pose(0);
  ghost.step();
  expect(ghost.pose(0.5).x).toBe(5);
  ghost.step();
  expect(ghost.pose(1).angle).toBeCloseTo(2 * Math.PI);
  for (let i = 0; i < 10; i++) ghost.step();
  expect(ghost.pose(1).x).toBe(55);
  expect(ghost.finishTicks).toBe(5.5);
  ghost.reset();
  expect(ghost.pose(1)).toEqual(start);
});

it('rejects missing samples, invalid angles and impossible times', () => {
  for (const samples of [[], [0, 0, 0], [1, 2, 256, 1, 2, 0], [1, 2, 0, 3, NaN, 0]]) {
    expect(() => new PathGhost({ finishTicks: 4, samples })).toThrow();
  }
  expect(() => new PathGhost({ finishTicks: -1, samples: [0, 0, 0] })).toThrow();
});
