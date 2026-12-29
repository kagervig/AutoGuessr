// Tests for the short rules players see before a game.
import { describe, expect, it } from "vitest";
import { GameMode } from "./constants";
import { getModeLabel, getModeRules } from "./modes";

describe("getModeRules", () => {
  it.each([
    [GameMode.Daily, ["Four choices", "30 seconds a car", "One try a day"]],
    [GameMode.Easy, ["Four choices", "15 seconds a car"]],
    [GameMode.Hardcore, ["Type the make, model and year", "45 seconds a car"]],
    [GameMode.TimeAttack, ["Four choices", "30 seconds for the whole game"]],
    [GameMode.HigherLower, ["Pick the older car", "15 seconds a pair", "One miss ends the game"]],
  ])("explains %s", (mode, rules) => {
    expect(getModeRules(mode)).toEqual(rules);
  });
});

describe("getModeLabel", () => {
  it("still names a retired mode", () => {
    expect(getModeLabel("practice")).toBe("Garage");
  });
});
