// Tests for decade helpers.
import { describe, expect, it } from "vitest";
import { formatDecade, getPlausibleYears, toDecade } from "./decades";

describe("formatDecade", () => {
  it.each([[1960, "60s"], [1990, "90s"], [2000, "2000s"], [2010, "2010s"]])("writes %i as %s", (decade, label) => {
    expect(formatDecade(decade)).toBe(label);
  });
});

describe("toDecade", () => {
  it.each([[1969, 1960], [1970, 1970]])("puts %i in %i", (year, decade) => {
    expect(toDecade(year)).toBe(decade);
  });
});

describe("getPlausibleYears", () => {
  it("leaves out a mistyped year", () => {
    expect(getPlausibleYears().lte).toBeLessThan(12018);
  });
});
