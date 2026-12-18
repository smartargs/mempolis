import { describe, expect, it } from 'vitest';
import { finishGap } from '../../src/client/hud/index.ts';
import { TICK_RATE } from '../../src/sim/index.ts';

describe('finish card', () => {
  it('leaves the comparison blank on the first finish', () => {
    expect(finishGap(1680, null)).toEqual({ text: '', trend: 'even' });
  });

  it('compares a new record with the previous best in seconds', () => {
    expect(finishGap(1680 - TICK_RATE / 4, 1680)).toEqual({ text: '−0.250 s vs best', trend: 'better' });
  });

  it('shows how much slower the lap was to the nearest millisecond', () => {
    expect(finishGap(1681, 1680)).toEqual({ text: '+0.017 s vs best', trend: 'worse' });
  });

  it('does not show a signed zero for a tie', () => {
    expect(finishGap(1680, 1680)).toEqual({ text: 'Matched best', trend: 'even' });
  });
});
