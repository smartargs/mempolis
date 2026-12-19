import { afterEach, describe, expect, it, vi } from 'vitest';
import { challengerFor, rememberChallenger } from '../src/index.ts';
import { challengeResult } from '../src/client/hud/index.ts';

describe('published lap challenges', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('associates the displayed driver with the exact circuit and replay in this tab', () => {
    const data = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) });
    expect(challengerFor('circuit', 'record')).toBeUndefined();
    rememberChallenger('circuit', 'record', 'Nova');
    expect(challengerFor('circuit', 'record')).toBe('Nova');
    expect(challengerFor('other', 'record')).toBeUndefined();
    expect(challengerFor('circuit', 'different')).toBeUndefined();
  });

  it('allows ordinary ghost races when session storage is disabled', () => {
    vi.stubGlobal('sessionStorage', undefined);
    rememberChallenger('circuit', 'record', 'Nova');
    expect(challengerFor('circuit', 'record')).toBeUndefined();
  });

  it('compares wins, ties and losses at displayed precision', () => {
    const lap = { driver: 'Nova', finishTicks: 1650.024 };
    expect(challengeResult(1620, lap)).toEqual({ trend: 'better', text: '−0.500 s', reference: 'vs Nova' });
    expect(challengeResult(1650, lap)).toEqual({ trend: 'even', text: 'Tied', reference: 'vs Nova' });
    expect(challengeResult(1650.036, lap)).toEqual({ trend: 'worse', text: '+0.001 s', reference: 'vs Nova' });
  });
});
