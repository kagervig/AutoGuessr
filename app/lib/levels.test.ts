// Tests for turning XP into levels and ranks.
import { describe, expect, it } from "vitest";
import { getLevelProgress, getRank, getXpToReach } from "./levels";

describe("getXpToReach", () => {
  it.each([[1, 0], [2, 150], [3, 400], [10, 4950], [25, 31200]])("level %i takes %i XP", (level, xp) => {
    expect(getXpToReach(level)).toBe(xp);
  });
});

describe("getLevelProgress", () => {
  it("starts a player at level 1", () => {
    expect(getLevelProgress(0)).toEqual({ xp: 0, level: 1, rank: "Learner", xpIntoLevel: 0, xpForLevel: 150 });
  });

  it("stays on a level until the last XP is earned", () => {
    expect(getLevelProgress(149).level).toBe(1);
  });

  it("carries extra XP into the next level", () => {
    expect(getLevelProgress(200)).toMatchObject({ level: 2, xpIntoLevel: 50, xpForLevel: 250 });
  });
});

describe("getRank", () => {
  it.each([[4, "Learner"], [5, "Club Racer"], [19, "Rally"], [80, "Legend"]])("level %i is %s", (level, rank) => {
    expect(getRank(level)).toBe(rank);
  });
});
