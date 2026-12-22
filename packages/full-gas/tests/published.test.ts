import { describe, expect, it } from 'vitest';
import { competitionLap, publication } from '../src/index.ts';
import { RECORD, RIVAL } from './fixtures/published-sim8.ts';

describe('a circuit minted under simulation 8', () => {
  it('still verifies its permanent record, so a new simulation has to ship with the old one', () => {
    expect(publication(JSON.parse(RECORD)).record).toBe(RECORD);
  });

  it('still accepts a new driver, so a featured circuit stays raceable after a physics update', () => {
    const { target, lap } = competitionLap(JSON.parse(RECORD), RIVAL);
    expect(target).toBe(15625);
    expect(lap).toBeGreaterThan(target);
  });
});
