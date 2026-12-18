import type { TrackDef } from '../track/index.ts';

type Points = ReadonlyArray<readonly [number, number]>;

const START_STRAIGHT: Points = [
  [0, 0],
  [600, 0],
];
const LEFT_KINK: Points = [
  [960, -215],
  [1360, -215],
];
const RIGHT_SWEEPER_SOUTH: Points = [
  [1800, 50],
  [1950, 450],
  [1850, 850],
];
const ESSES: Points = [
  [2105, 1200],
  [1835, 1550],
  [2105, 1900],
  [1890, 2220],
];
const LONG_LEFT_ONTO_BOTTOM_STRAIGHT: Points = [
  [2060, 2500],
  [2400, 2630],
  [2800, 2510],
];
const DOUBLE_APEX_LEFT_NORTH: Points = [
  [3150, 2330],
  [3250, 1900],
  [3350, 1500],
];
const S_BENDS: Points = [
  [3125, 1150],
  [3440, 800],
  [3170, 450],
];
const HAIRPIN_RIGHT: Points = [
  [3250, 150],
  [3309, 9],
  [3450, -50],
  [3591, 9],
  [3650, 150],
];
const FAST_SWEEP_SOUTH_EAST: Points = [
  [3700, 550],
  [3950, 900],
  [3850, 1250],
  [4100, 1550],
  [4550, 1600],
];
const CHICANE: Points = [
  [4880, 1430],
  [5180, 1680],
  [5530, 1470],
];
const RETURN_NORTH: Points = [
  [5960, 1440],
  [6280, 1140],
  [6350, 730],
  [6130, 320],
  [5600, 100],
  [5260, -340],
  [4820, -670],
];
const BACK_STRAIGHT_AND_FINAL_TURN: Points = [
  [4120, -720],
  [3350, -680],
  [2700, -990],
  [2000, -1000],
  [1350, -780],
  [700, -780],
  [100, -1020],
  [-420, -940],
  [-760, -650],
  [-780, -260],
  [-500, 0],
];

/**
 * First course: left kink, right sweeper, a run of esses, a long left, a
 * double-apex corner, S-bends into a hairpin, a fast sweep, a chicane and a
 * northern return to the start/finish straight.
 */
export const NEON_DISTRICT: TrackDef = {
  id: 'neon-district',
  name: 'Neon District',
  version: 4,
  time: 'night',
  width: 160,
  points: [
    ...START_STRAIGHT,
    ...LEFT_KINK,
    ...RIGHT_SWEEPER_SOUTH,
    ...ESSES,
    ...LONG_LEFT_ONTO_BOTTOM_STRAIGHT,
    ...DOUBLE_APEX_LEFT_NORTH,
    ...S_BENDS,
    ...HAIRPIN_RIGHT,
    ...FAST_SWEEP_SOUTH_EAST,
    ...CHICANE,
    ...RETURN_NORTH,
    ...BACK_STRAIGHT_AND_FINAL_TURN,
  ],
};
