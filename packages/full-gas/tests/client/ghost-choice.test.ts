import { describe, expect, it } from 'vitest';
import { nextGhostChoice, parseGhostChoice } from '../../src/client/ghost/index.ts';

describe('ghost choice', () => {
  it('cycles personal best, author, off', () => {
    expect(nextGhostChoice('best', true)).toBe('author');
    expect(nextGhostChoice('author', true)).toBe('off');
    expect(nextGhostChoice('off', true)).toBe('best');
  });

  it('skips the author ghost when the track has none', () => {
    expect(nextGhostChoice('best', false)).toBe('off');
  });

  it('parses only valid stored values', () => {
    expect(parseGhostChoice('author')).toBe('author');
    expect(parseGhostChoice('nonsense')).toBeNull();
    expect(parseGhostChoice(null)).toBeNull();
  });
});
