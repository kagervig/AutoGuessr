// Tests for how a card's stats are written.
import { expect, it } from "vitest";
import { type BattleStatKey, formatStat, NEVER_REACHES_100 } from "./battle-stats";

it.each<[BattleStatKey, number, string]>([
  ["powerHp", 1500, "1,500 hp"],
  ["topSpeedKmh", 200, "200 km/h"],
  ["zeroTo100", 7.3, "7.3 s"],
  ["zeroTo100", 2.85, "2.85 s"],
  ["zeroTo100", NEVER_REACHES_100, "Never"],
  ["weightKg", 1650, "1,650 kg"],
  ["engineCc", 6276, "6,276 cc"],
  ["engineCc", 0, "Electric"],
  ["marketValueUsd", 75000, "US$75,000"],
  ["numberBuilt", 231875, "231,875"],
])("writes %s of %d as %s", (stat, value, text) => {
  expect(formatStat(stat, value)).toBe(text);
});
