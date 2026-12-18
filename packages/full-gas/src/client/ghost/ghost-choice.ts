/** Which ghost to race against: the personal best, the author run, or none shown. */
export type GhostChoice = 'best' | 'author' | 'off';

const CYCLE: readonly GhostChoice[] = ['best', 'author', 'off'];

/** Parses a stored choice, or null when it is not a valid one. */
export function parseGhostChoice(value: string | null): GhostChoice | null {
  return CYCLE.find((c) => c === value) ?? null;
}

/** The choice after `current`, skipping the author ghost when the track has none. */
export function nextGhostChoice(current: GhostChoice, hasAuthor: boolean): GhostChoice {
  let next = CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length];
  if (next === 'author' && !hasAuthor) next = CYCLE[(CYCLE.indexOf(next) + 1) % CYCLE.length];
  return next;
}

/** The ghost a link asks for with `?ghost=best|author|off`, or null when it asks for none. */
export function ghostFromUrl(search: string): GhostChoice | null {
  return parseGhostChoice(new URLSearchParams(search).get('ghost'));
}
