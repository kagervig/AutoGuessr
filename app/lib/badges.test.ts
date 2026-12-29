// Tests for which badges a player's record earns.
import { describe, expect, it } from "vitest";
import { BADGES, findEarnedBadges, getGoals, type PlayerFacts } from "./badges";

const NOTHING: PlayerFacts = {
  cardCount: 0, hasEveryCar: false, completeSets: 0, cardDecades: 0, ultraRareCards: 0, dailies: 0, bestStreak: 0,
  perfectDailies: 0, dailiesWithNoneRight: 0, cleanHardcoreGames: 0, quickAnswers: 0, bestMaker: 0, bestDecade: 0,
  longestHigherLower: 0, bestTimeAttack: 0, confirmedCars: 0,
};

describe("findEarnedBadges", () => {
  it("gives nothing to a new player", () => {
    expect(findEarnedBadges(NOTHING)).toEqual([]);
  });

  it("gives every tier up to the one reached", () => {
    expect(findEarnedBadges({ ...NOTHING, cardCount: 60 })).toEqual([
      { id: "collector", tier: 1 }, { id: "collector", tier: 2 },
    ]);
  });

  it("gives a badge that has only one tier", () => {
    expect(findEarnedBadges({ ...NOTHING, hasEveryCar: true })).toEqual([{ id: "full-binder", tier: 3 }]);
  });
});

describe("BADGES", () => {
  it.each(BADGES.map((badge) => [badge.id, badge] as const))("asks for more at each tier of %s", (_, badge) => {
    const goals = getGoals(badge).map(({ goal }) => goal);
    expect(goals).toEqual(goals.toSorted((a, b) => a - b));
  });

  it("uses each id once", () => {
    expect(new Set(BADGES.map((badge) => badge.id)).size).toBe(BADGES.length);
  });
});
