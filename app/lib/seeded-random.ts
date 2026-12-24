// Repeatable random numbers, for choices that must stay the same when a page reloads.

/**
 * Returns a function with the same contract as Math.random, whose sequence depends only on `seed`.
 * Uses FNV-1a to turn the seed into a number and mulberry32 to generate the sequence.
 */
export function createSeededRandom(seed: string): () => number {
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 0x01000193);
  }

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
