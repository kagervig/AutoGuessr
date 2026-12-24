// Tests for createSeededRandom.
import { describe, it, expect } from "vitest";
import { createSeededRandom } from "./seeded-random";

function take(seed: string, count: number) {
  const random = createSeededRandom(seed);
  return Array.from({ length: count }, () => random());
}

describe("createSeededRandom", () => {
  it("repeats the same sequence for the same seed", () => {
    expect(take("session-1", 5)).toEqual(take("session-1", 5));
  });

  it("gives a different sequence for a different seed", () => {
    expect(take("session-1", 5)).not.toEqual(take("session-2", 5));
  });

  it("stays within 0 (inclusive) and 1 (exclusive)", () => {
    expect(take("range", 500).every((n) => n >= 0 && n < 1)).toBe(true);
  });
});
