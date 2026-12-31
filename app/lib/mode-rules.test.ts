// Tests that the Rule Pack popup promises the same points the game gives.
import { describe, expect, it } from "vitest";
import { DAILY_DISCOVERY_BONUS, DAILY_HARDCORE_BONUS, DAILY_RARE_FIND_BONUS, GameMode } from "./constants";
import { proLevelBonus, scoreRound, scoreStreakRound, scoreTimeAttackRound } from "./game";
import { MODE_CONFIG } from "./mode-config";
import { MODE_RULES, ROUND_POINTS } from "./mode-rules";

const ALL_MODES = Object.values(GameMode);
const getValue = (mode: GameMode, label: string) => MODE_RULES[mode].points.find((row) => row.label === label)?.value;

function score(mode: GameMode, answer: Partial<Parameters<typeof scoreRound>[0]> = {}) {
  const { timeLimitMs } = MODE_CONFIG[mode];
  return scoreRound({ makeCorrect: true, modelCorrect: true, yearDelta: 0, elapsedMs: 0, timeLimitMs, mode, ...answer });
}

describe("MODE_RULES", () => {
  it.each(ALL_MODES)("explains %s on four cards", (mode) => {
    const { steps, points, tip, reward } = MODE_RULES[mode];
    expect(steps).toHaveLength(3);
    expect(points.length).toBeGreaterThan(1);
    expect(tip).not.toBe("");
    expect(reward.text).not.toBe("");
  });

  it("promises what a typed answer scores", () => {
    const { makePoints, modelPoints, yearBonus, timeBonus } = score(GameMode.Standard);
    expect({ makePoints, modelPoints, yearBonus, timeBonus }).toEqual({
      makePoints: ROUND_POINTS.make,
      modelPoints: ROUND_POINTS.model,
      yearBonus: ROUND_POINTS.year,
      timeBonus: ROUND_POINTS.speed,
    });
  });

  it.each([GameMode.Daily, GameMode.Easy])("shows one amount for a right pick in %s", (mode) => {
    const { makePoints, modelPoints } = score(mode);
    expect(getValue(mode, "Right car")).toBe(`+${makePoints + modelPoints}`);
    expect(getValue(mode, "Right make")).toBeUndefined();
  });

  it("promises 120 points for being two years out in Standard", () => {
    expect(score(GameMode.Standard, { yearDelta: 2 }).yearBonus).toBe(120);
    expect(MODE_RULES[GameMode.Standard].tip).toContain("120");
  });

  it("promises the largest bonus for a tricky photo", () => {
    expect(proLevelBonus(1, 99)).toBe(ROUND_POINTS.trickyPhoto);
  });

  it("gives one amount for the daily's special cars, because all three pay the same", () => {
    expect(new Set([DAILY_DISCOVERY_BONUS, DAILY_HARDCORE_BONUS, DAILY_RARE_FIND_BONUS]).size).toBe(1);
  });

  it("promises what Time Attack and Higher or Lower score", () => {
    expect(getValue(GameMode.TimeAttack, "Right car")).toBe(`+${scoreTimeAttackRound(true).pointsEarned}`);
    expect(getValue(GameMode.HigherLower, "First right pick")).toBe(`+${scoreStreakRound(true, 1).pointsEarned}`);
    expect(getValue(GameMode.HigherLower, "Third in a row")).toBe(`+${scoreStreakRound(true, 3).pointsEarned}`);
  });
});
