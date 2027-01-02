// Tests for the sums behind turning the binder's pages.
import { describe, expect, it } from "vitest";
import { clampSpread, countLeaves, getTurnPages, toSpread } from "./page-turn";

describe("toSpread", () => {
  it("finds the left page of a pair", () => {
    expect(toSpread(5, 2)).toBe(4);
  });

  it("is the page itself when one shows at a time", () => {
    expect(toSpread(5, 1)).toBe(5);
  });
});

describe("clampSpread", () => {
  it("stops at the last pair", () => {
    expect(clampSpread(30, 9, 2)).toBe(8);
  });

  it("stops at the first page", () => {
    expect(clampSpread(-2, 9, 2)).toBe(0);
  });

  it("copes with an empty book", () => {
    expect(clampSpread(3, 0, 2)).toBe(0);
  });
});

describe("countLeaves", () => {
  it("shows at most four", () => {
    expect(countLeaves({ from: 0, to: 20 }, 2)).toBe(4);
  });
});

describe("getTurnPages", () => {
  it("turns one page over the next on a phone", () => {
    expect(getTurnPages({ from: 3, to: 4 }, 1)).toEqual({ under: [4], leaves: [{ front: 3, back: null }] });
  });

  it("carries the next pair's left page on the back of the leaf", () => {
    expect(getTurnPages({ from: 2, to: 4 }, 2)).toEqual({ under: [2, 5], leaves: [{ front: 3, back: 4 }] });
  });

  it("uses the same pages when turning back", () => {
    expect(getTurnPages({ from: 4, to: 2 }, 2)).toEqual(getTurnPages({ from: 2, to: 4 }, 2));
  });
});
