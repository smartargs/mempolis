/** World pixels per metre for road geometry and speed. */
export const PX_PER_METRE = 15;

const MAX_SPEED = 13.125;

/** Input bit: steer left. */
export const INPUT_LEFT = 1;
/** Input bit: steer right. */
export const INPUT_RIGHT = 2;
/** Both input bits at once: brake. */
export const INPUT_BRAKE = INPUT_LEFT | INPUT_RIGHT;

/**
 * Handling constants, per 60 Hz tick. Speeds are world pixels per tick, turn
 * rates are binary angle units per tick (65536 = full turn). Every car uses
 * these exact values; cosmetics never touch them.
 */
export const PHYSICS = {
  /** Drift-release boosts. Off for now: releasing a drift gives no speed burst. */
  boostEnabled: false,
  /** Absolute speed limit, including sideways motion. */
  maxSpeed: MAX_SPEED,
  /** End of the fast launch phase at 80% of maximum speed. */
  cruiseSpeed: MAX_SPEED * 0.8,
  /** Extra speed gained per tick on a straight above cruising speed. */
  straightAccel: 0.012,
  /** Acceleration is stronger at low speed: accelBase + accelLow * (1 - v / cruise). */
  accelBase: 0.045,
  /** See {@link PHYSICS.accelBase}. */
  accelLow: 0.11,
  /** Reduction in acceleration at full steering lock above cruise. */
  turnDecel: 0.04,
  /** Acceleration while boosting. */
  boostAccel: 0.4,
  /** Top speed while drifting. */
  driftSpeed: 8.8,
  /** Deceleration toward drift speed. */
  driftDecel: 0.05,
  /** Deceleration while braking. */
  brakeDecel: 0.3,
  /** Braking never slows the car below this speed. */
  brakeMinSpeed: 1.5,
  /** Deceleration while rolling out after the finish. */
  coastDecel: 0.15,

  /** Turn rate on grip. */
  turnRate: 450,
  /** Turn rate while drifting. */
  driftTurnRate: 580,
  /** Turn rate while sliding after an overheated drift. */
  slipTurnRate: 190,
  /** Below this speed steering is scaled down. */
  turnFullSpeed: 3.5,
  /** Understeer: at cruise speed the turn rate is reduced by this share. */
  turnSpeedLoss: 0.22,
  /** Steering lock gained per tick while a direction is held. */
  steerRampUp: 0.25,
  /** Steering lock lost per tick while released or countersteering. */
  steerReturn: 0.25,

  /** Share of sideways velocity kept each tick on grip. */
  gripNormal: 0.75,
  /** Share of sideways velocity kept each tick while drifting. */
  gripDrift: 0.93,
  /** Share of sideways velocity kept each tick while sliding. */
  gripSlip: 0.97,
  /** The tyres cancel at most this much sideways speed per tick: past it, the car slides. */
  gripLimit: 0.3,

  /** Ticks a direction must be held before a drift starts. */
  driftEntryTicks: 5,
  /** Minimum forward speed to start a drift. */
  driftMinSpeed: 4,
  /** Drift ticks to reach charge tier 1. */
  tier1Ticks: 24,
  /** Drift ticks to reach charge tier 2. */
  tier2Ticks: 50,
  /** Drift ticks after which the tyres overheat and the car slides. */
  overheatTicks: 80,
  /** Boost length after releasing a tier-1 drift. */
  boostTicksTier1: 24,
  /** Boost length after releasing a tier-2 drift. */
  boostTicksTier2: 42,
  /** Length of the slide after an overheat. */
  slipTicks: 30,
  /** Share of speed kept when the tyres overheat. */
  slipSpeedFactor: 0.7,
  /** Share of forward speed kept each tick while sliding. */
  slipDrag: 0.985,

  /** Collision radius of every car. */
  carRadius: 13,
  /** Velocity kept on each tick of wall contact. */
  scrape: 0.93,
  /** Extra speed lost per unit of speed driven into the wall, once per hit (not while sliding along it). */
  wallImpactLoss: 1.2,
  /** Share of the speed driven into the wall that bounces the car back off it. */
  wallBounce: 0.2,
  /** On a fresh hit, the nose is deflected this share of the way toward the wall's direction. */
  wallDeflect: 0.5,
  /** While touching a wall nose-first, the car swings toward the wall's direction by up to this much per tick. */
  wallAlignRate: 700,
  /** While touching a wall, steering keeps at least this share of its effect even at a standstill. */
  wallMinTurn: 0.5,
} as const;
