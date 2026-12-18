/**
 * Deterministic race simulation: no DOM, no `Math.random`, no `Math.sin`/`Math.cos`,
 * no clocks. The same inputs give the same result in every browser and in the
 * backend verifier.
 */
export * from './math/index.ts';
export * from './track/index.ts';
export * from './physics/index.ts';
export * from './race/index.ts';
export * from './replay/index.ts';
export * from './tracks/index.ts';
