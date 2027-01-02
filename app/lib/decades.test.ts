// Tests for decade helpers.
import { describe, expect, it } from "vitest";
import { getPlausibleYears } from "./decades";

describe("getPlausibleYears", () => {
  it("leaves out a mistyped year", () => {
    expect(getPlausibleYears().lte).toBeLessThan(12018);
  });
});
