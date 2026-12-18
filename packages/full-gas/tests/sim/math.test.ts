import { describe, expect, it } from 'vitest';
import { ANGLE_UNITS, cosA, sinA } from '../../src/sim/index.ts';

describe('angles', () => {
  it('has exact cardinal values and unit length everywhere', () => {
    expect(sinA(0)).toBe(0);
    expect(cosA(0)).toBe(1);
    expect(sinA(ANGLE_UNITS / 4)).toBe(1);
    expect(cosA(ANGLE_UNITS / 2)).toBe(-1);
    for (let a = 0; a < ANGLE_UNITS; a += 16) {
      expect(Math.abs(sinA(a) ** 2 + cosA(a) ** 2 - 1)).toBeLessThan(1e-12);
    }
  });
});
