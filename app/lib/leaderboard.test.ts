// Tests for the leaderboard's pure rules: UTC period starts, the weekly daily sum, and score units.
import { describe, it, expect } from "vitest";
import { GameMode } from "./constants";
import { periodStartUtc, isDailyWeekSum, isBoardPeriod, unitLabel, formatAmount } from "./leaderboard";

describe("periodStartUtc", () => {
  it("starts the day at midnight UTC", () => {
    expect(periodStartUtc("day", new Date("2026-12-30T15:30:00Z")).toISOString()).toBe("2026-12-30T00:00:00.000Z");
  });

  it("starts the week on the UTC Monday for a midweek day", () => {
    expect(periodStartUtc("week", new Date("2026-12-30T15:30:00Z")).toISOString()).toBe("2026-12-28T00:00:00.000Z");
  });

  it("counts Sunday as the end of the week, not the start", () => {
    expect(periodStartUtc("week", new Date("2027-01-03T09:00:00Z")).toISOString()).toBe("2026-12-28T00:00:00.000Z");
  });

  it("keeps a Monday as its own week start", () => {
    expect(periodStartUtc("week", new Date("2026-12-28T23:59:00Z")).toISOString()).toBe("2026-12-28T00:00:00.000Z");
  });

  it("reaches back to the epoch for all time", () => {
    expect(periodStartUtc("alltime").getTime()).toBe(0);
  });
});

describe("isDailyWeekSum", () => {
  it("adds up the daily only for the weekly board", () => {
    expect(isDailyWeekSum(GameMode.Daily, "week")).toBe(true);
  });

  it("takes the single best daily on other periods", () => {
    expect(isDailyWeekSum(GameMode.Daily, "day")).toBe(false);
  });

  it("never sums a non-daily board", () => {
    expect(isDailyWeekSum(GameMode.Easy, "week")).toBe(false);
  });
});

describe("isBoardPeriod", () => {
  it("accepts a known period", () => {
    expect(isBoardPeriod("week")).toBe(true);
  });

  it("rejects an unknown period", () => {
    expect(isBoardPeriod("month")).toBe(false);
  });
});

describe("formatAmount", () => {
  it("counts one car without a plural", () => {
    expect(formatAmount(GameMode.TimeAttack, 1)).toBe("1 car");
  });

  it("pluralizes cars", () => {
    expect(formatAmount(GameMode.TimeAttack, 20)).toBe("20 cars");
  });

  it("shows a bare number for Higher or Lower", () => {
    expect(formatAmount(GameMode.HigherLower, 7)).toBe("7");
  });

  it("formats points with a thousands separator", () => {
    expect(formatAmount(GameMode.Standard, 22350)).toBe("22,350 points");
  });
});

describe("unitLabel", () => {
  it("labels Time Attack in cars", () => {
    expect(unitLabel(GameMode.TimeAttack)).toBe("cars");
  });

  it("labels Higher or Lower as in a row", () => {
    expect(unitLabel(GameMode.HigherLower)).toBe("in a row");
  });

  it("labels the rest as points", () => {
    expect(unitLabel(GameMode.Standard)).toBe("points");
  });
});
