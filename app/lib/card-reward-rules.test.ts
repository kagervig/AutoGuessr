// Tests for which cards players can earn, and when.
import { describe, expect, it } from "vitest";
import { canOfferAfterBattle, getOwedLevels, isHoloLevel } from "./card-reward-rules";

describe("canOfferAfterBattle", () => {
  it.each(["common", "uncommon"] as const)("offers a %s car after an easy win", (rarity) => {
    expect(canOfferAfterBattle("easy", rarity)).toBe(true);
  });

  it.each(["rare", "ultra_rare"] as const)("doesn't offer a %s car after an easy win", (rarity) => {
    expect(canOfferAfterBattle("easy", rarity)).toBe(false);
  });

  it.each(["common", "uncommon", "rare", "ultra_rare"] as const)("offers a %s car after a blind win", (rarity) => {
    expect(canOfferAfterBattle("blind", rarity)).toBe(true);
  });
});

describe("getOwedLevels", () => {
  it("owes nothing before level 5", () => {
    expect(getOwedLevels(4, [])).toEqual([]);
  });

  it("owes a player at level 23 their first four cards", () => {
    expect(getOwedLevels(23, [])).toEqual([5, 10, 15, 20]);
  });

  it("leaves out levels that have paid", () => {
    expect(getOwedLevels(20, [5, 15])).toEqual([10, 20]);
  });

  it("keeps going past the last rank", () => {
    expect(getOwedLevels(60, []).at(-1)).toBe(60);
  });
});

describe("isHoloLevel", () => {
  it.each([5, 10, 20, 35, 50])("gives a holo at level %i, which starts a rank", (level) => {
    expect(isHoloLevel(level)).toBe(true);
  });

  it.each([15, 25, 55])("gives a normal card at level %i", (level) => {
    expect(isHoloLevel(level)).toBe(false);
  });
});
