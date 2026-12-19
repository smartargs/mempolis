import { describe, expect, it } from 'vitest';
import { finishGap, ghostGap } from '../../src/client/hud/index.ts';
import { TICK_RATE } from '../../src/sim/index.ts';

describe('finish card', () => {
  it('compares against the active recording even when there was no previous best', () => {
    expect(ghostGap(1665, { kind: 'author', finishTicks: 1680 }))
      .toEqual({ text: '−0.250 s', reference: 'vs author ghost', trend: 'better' });
    expect(ghostGap(1681, { kind: 'best', finishTicks: 1680 }))
      .toEqual({ text: '+0.017 s', reference: 'vs your ghost', trend: 'worse' });
  });

  it('uses the displayed milliseconds for a tie or a very close gap', () => {
    expect(ghostGap(1680.02, { kind: 'author', finishTicks: 1680 }))
      .toEqual({ text: 'Tied', reference: 'vs author ghost', trend: 'even' });
    expect(ghostGap(1679.96, { kind: 'best', finishTicks: 1680 }))
      .toEqual({ text: '−0.001 s', reference: 'vs your ghost', trend: 'better' });
  });

  it('leaves the comparison blank on the first finish', () => {
    expect(finishGap(1680, null)).toEqual({ text: '', reference: '', trend: 'even' });
  });

  it('compares a new record with the previous best in seconds', () => {
    expect(finishGap(1680 - TICK_RATE / 4, 1680)).toEqual({ text: '−0.250 s', reference: 'vs best', trend: 'better' });
  });

  it('shows how much slower the lap was to the nearest millisecond', () => {
    expect(finishGap(1681, 1680)).toEqual({ text: '+0.017 s', reference: 'vs best', trend: 'worse' });
  });

  it('does not show a signed zero for a tie', () => {
    expect(finishGap(1680, 1680)).toEqual({ text: 'Tied', reference: 'vs best', trend: 'even' });
  });
});
