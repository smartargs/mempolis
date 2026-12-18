import { describe, expect, it } from 'vitest';
import { CIRCUITS, NEON_DISTRICT, SIM_VERSION, buildTrack, decodeInputs, runReplay } from '../../src/sim/index.ts';
import { MEDALS, MEDAL_SETS, finishMedals, medalFor, medalsFor, nextMedal, targetFor, type MedalTimes } from '../../src/medals/index.ts';
import { base64ToBytes } from '../../src/client/storage/index.ts';

const TIMES: MedalTimes = { bronze: 400, silver: 300, gold: 200 };

describe('medal rules', () => {
  it('awards the hardest medal whose time is met, inclusive', () => {
    expect(medalFor(401, TIMES)).toBeNull();
    expect(medalFor(400, TIMES)).toBe('bronze');
    expect(medalFor(250, TIMES)).toBe('silver');
    expect(medalFor(200, TIMES)).toBe('gold');
    expect(medalFor(99, TIMES)).toBe('gold');
  });

  it('orders medals from easiest to hardest', () => {
    expect(nextMedal(null)).toBe('bronze');
    expect(nextMedal('silver')).toBe('gold');
    expect(nextMedal('gold')).toBeNull();
  });

  it('targets the next medal above the personal best', () => {
    expect(targetFor(null, TIMES)).toEqual({ medal: 'bronze', ticks: 400 });
    expect(targetFor(250, TIMES)).toEqual({ medal: 'gold', ticks: 200 });
    expect(targetFor(150, TIMES)).toBeNull();
  });

  it('reports a new medal and the gap to the next one', () => {
    expect(finishMedals(250, 350, TIMES)).toEqual({
      medal: 'silver',
      improved: true,
      next: { medal: 'gold', ticks: 200, gapTicks: 50 },
    });
    expect(finishMedals(260, 220, TIMES).improved).toBe(false);
    expect(finishMedals(450, null, TIMES)).toEqual({
      medal: null,
      improved: false,
      next: { medal: 'bronze', ticks: 400, gapTicks: 50 },
    });
  });
});

describe('medal sets', () => {
  it('are keyed to the current simulation rules, so handling changes force a retune', () => {
    for (const key of Object.keys(MEDAL_SETS)) expect(key).toMatch(new RegExp(`:sim${SIM_VERSION}$`));
    expect(medalsFor(buildTrack(NEON_DISTRICT))).not.toBeNull();
  });

  it('get strictly harder from bronze to gold', () => {
    for (const set of Object.values(MEDAL_SETS)) {
      const times = MEDALS.map((m) => set.times[m]);
      for (let i = 1; i < times.length; i++) expect(times[i]).toBeLessThan(times[i - 1]);
    }
  });

  it.each(CIRCUITS)('$def.name has an author run that reproduces its time exactly', ({ def }) => {
    const track = buildTrack(def);
    const medals = medalsFor(track)!;
    const replay = runReplay(track, decodeInputs(base64ToBytes(medals.authorRun.inputs)));
    expect(replay.finished).toBe(true);
    expect(replay.finishTicks).toBe(medals.authorRun.finishTicks);
  });
});
