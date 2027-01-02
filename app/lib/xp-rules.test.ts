// Tests for how much XP things are worth.
import { describe, expect, it } from "vitest";
import { getDailyXp, limitGameXp } from "./xp-rules";

it("pays for finishing a daily and for each right answer", () => {
  expect(getDailyXp(7)).toBe(170);
});

describe("limitGameXp", () => {
  it("pays in full under the day's limit", () => {
    expect(limitGameXp(80, 100)).toBe(80);
  });

  it("pays only what is left of the day's limit", () => {
    expect(limitGameXp(80, 260)).toBe(40);
  });

  it("pays nothing once the limit is reached", () => {
    expect(limitGameXp(80, 300)).toBe(0);
  });
});
