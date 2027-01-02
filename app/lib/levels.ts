// How XP turns into levels, and the licence rank that goes with each level.

const FIRST_LEVEL_XP = 150;
/** How much more each level costs than the one before it. */
const LEVEL_XP_STEP = 100;

/** Lowest first. */
export const RANKS = [
  { name: "Learner", level: 1 },
  { name: "Club Racer", level: 5 },
  { name: "Rally", level: 10 },
  { name: "GT", level: 20 },
  { name: "Le Mans", level: 35 },
  { name: "Legend", level: 50 },
] as const;
export type RankName = (typeof RANKS)[number]["name"];

export interface LevelProgress {
  xp: number;
  level: number;
  rank: RankName;
  /** XP earned since reaching this level. */
  xpIntoLevel: number;
  /** XP between this level and the next. */
  xpForLevel: number;
}

/** All the XP it takes to go from nothing to a level. */
export function getXpToReach(level: number): number {
  const steps = level - 1;
  return FIRST_LEVEL_XP * steps + (LEVEL_XP_STEP * steps * (steps - 1)) / 2;
}

export function getRank(level: number): RankName {
  return RANKS.findLast((rank) => level >= rank.level)?.name ?? RANKS[0].name;
}

export function getLevelProgress(xp: number): LevelProgress {
  let level = 1;
  while (xp >= getXpToReach(level + 1)) level += 1;
  const start = getXpToReach(level);
  return { xp, level, rank: getRank(level), xpIntoLevel: xp - start, xpForLevel: getXpToReach(level + 1) - start };
}
