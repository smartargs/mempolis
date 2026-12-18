/**
 * Binary angle units per full turn. Heading 0 points along +x; positive turns are
 * clockwise on screen, because y points down.
 */
export const ANGLE_UNITS = 65536;

/** Mask that wraps a binary angle into [0, ANGLE_UNITS). */
export const ANGLE_MASK = ANGLE_UNITS - 1;

const TABLE_SIZE = 4096;
const TABLE_MASK = TABLE_SIZE - 1;
const QUARTER = TABLE_SIZE / 4;
const SHIFT = 4;
const SERIES_TERMS = 10;

function seriesSin(x: number): number {
  const x2 = x * x;
  let term = x;
  let sum = x;
  for (let k = 1; k <= SERIES_TERMS; k++) {
    term = (-term * x2) / ((2 * k) * (2 * k + 1));
    sum += term;
  }
  return sum;
}

function buildQuarterWave(): Float64Array {
  const quarter = new Float64Array(QUARTER + 1);
  for (let i = 0; i <= QUARTER; i++) quarter[i] = seriesSin((i * (Math.PI / 2)) / QUARTER);
  quarter[0] = 0;
  quarter[QUARTER] = 1;
  return quarter;
}

function buildSineTable(): Float64Array {
  const quarter = buildQuarterWave();
  const table = new Float64Array(TABLE_SIZE);
  for (let i = 0; i < TABLE_SIZE; i++) {
    if (i <= QUARTER) table[i] = quarter[i];
    else if (i <= 2 * QUARTER) table[i] = quarter[2 * QUARTER - i];
    else if (i <= 3 * QUARTER) table[i] = -quarter[i - 2 * QUARTER];
    else table[i] = -quarter[TABLE_SIZE - i];
  }
  return table;
}

const SIN = buildSineTable();

/**
 * Sine of a binary angle. The lookup table is built with IEEE-754 `+`, `*` and `/`
 * only, so results are bit-identical in every JavaScript engine, unlike `Math.sin`.
 */
export function sinA(angle: number): number {
  return SIN[(angle >> SHIFT) & TABLE_MASK];
}

/** Cosine of a binary angle; deterministic like {@link sinA}. */
export function cosA(angle: number): number {
  return SIN[((angle >> SHIFT) + QUARTER) & TABLE_MASK];
}

/** Deterministic binary heading closest to the direction (dx, dy). */
export function headingFromVector(dx: number, dy: number): number {
  let best = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < TABLE_SIZE; i++) {
    const dot = dx * SIN[(i + QUARTER) & TABLE_MASK] + dy * SIN[i];
    if (dot > bestDot) {
      bestDot = dot;
      best = i;
    }
  }
  return best << SHIFT;
}

/** Converts a binary angle to radians. For rendering only, never inside the simulation. */
export function angleToRadians(angle: number): number {
  return (angle / ANGLE_UNITS) * Math.PI * 2;
}
