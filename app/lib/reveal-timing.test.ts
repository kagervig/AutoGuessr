// Tests for reveal timing and tile layout.
import { describe, expect, it } from "vitest";
import { getOpenTileCount, getProgress, getShuffledOrder, layoutTiles } from "./reveal-timing";

describe("getProgress", () => {
  it("holds still between steps", () => {
    expect(getProgress(9, 5, 4, false)).toBe(0.25);
  });

  it("moves all the time when smooth", () => {
    expect(getProgress(10, 5, 4, true)).toBe(0.5);
  });

  it("stops at fully clear", () => {
    expect(getProgress(999, 5, 4, false)).toBe(1);
  });
});

describe("getOpenTileCount", () => {
  it.each([[0, 3], [4.9, 3], [5, 4], [30, 9], [60, 9]])("after %d seconds shows %i of 9", (seconds, open) => {
    expect(getOpenTileCount(seconds, 3, 5, 9)).toBe(open);
  });
});

describe("layoutTiles", () => {
  it.each([1, 2, 7, 9, 12, 30])("makes exactly %i tiles", (count) => {
    expect(layoutTiles(count)).toHaveLength(count);
  });

  it.each([7, 9, 30])("covers the whole image with %i tiles", (count) => {
    const area = layoutTiles(count).reduce((sum, { width, height }) => sum + width * height, 0);
    expect(area).toBeCloseTo(1);
  });
});

describe("getShuffledOrder", () => {
  it("uses every tile once", () => {
    expect(getShuffledOrder(9, 4).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("differs between photos", () => {
    expect(getShuffledOrder(9, 1)).not.toEqual(getShuffledOrder(9, 2));
  });
});
