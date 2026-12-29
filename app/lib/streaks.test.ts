// Tests for daily streaks and the missed day they forgive.
import { describe, expect, it } from "vitest";
import { getStreaks } from "./streaks";

const days = (...numbers: number[]) => numbers.map((n) => `2026-12-${String(n).padStart(2, "0")}`);

describe("getStreaks", () => {
  it("is zero for someone who hasn't played", () => {
    expect(getStreaks([], "2026-12-10")).toEqual({ current: 0, best: 0 });
  });

  it("counts days in a row", () => {
    expect(getStreaks(days(8, 9, 10), "2026-12-10")).toEqual({ current: 3, best: 3 });
  });

  it("keeps the streak going until today is over", () => {
    expect(getStreaks(days(8, 9), "2026-12-10").current).toBe(2);
  });

  it("forgives one missed day", () => {
    expect(getStreaks(days(6, 7, 9, 10), "2026-12-10").current).toBe(4);
  });

  it("doesn't forgive two missed days together", () => {
    expect(getStreaks(days(6, 7, 10), "2026-12-10")).toEqual({ current: 1, best: 2 });
  });

  it("doesn't forgive a second missed day in the same week", () => {
    expect(getStreaks(days(1, 3, 5), "2026-12-05")).toEqual({ current: 1, best: 2 });
  });

  it("forgives another missed day a week later", () => {
    expect(getStreaks(days(1, 3, 4, 5, 6, 7, 8, 10), "2026-12-10").current).toBe(8);
  });

  it("ends when the player stays away", () => {
    expect(getStreaks(days(1, 2, 3), "2026-12-10")).toEqual({ current: 0, best: 3 });
  });
});
