// Tests that no rule card ever leaves the screen.
import { describe, expect, it } from "vitest";
import { getAsidePose, getCorners, getDragPose, getRuleCardLayout } from "./layout";
import type { CardPose, RuleCardLayout } from "./layout";

const TABLES = [[320, 330], [360, 380], [375, 450], [390, 480], [430, 560], [768, 700], [959, 600], [960, 400], [1280, 520], [1920, 800]];

function isInside(pose: CardPose, layout: RuleCardLayout, width: number, height: number): boolean {
  return getCorners(pose, layout).every(({ x, y }) => Math.abs(x) <= width / 2 && Math.abs(y) <= height / 2);
}

describe("getRuleCardLayout", () => {
  it.each(TABLES)("keeps every card on a %d by %d table", (width, height) => {
    const layout = getRuleCardLayout(width, height);
    expect(layout.poses.every((pose) => isInside(pose, layout, width, height))).toBe(true);
  });

  it("piles the cards on a phone and spreads them on a wide screen", () => {
    expect(getRuleCardLayout(390, 480).isSpread).toBe(false);
    expect(getRuleCardLayout(1280, 520).isSpread).toBe(true);
  });
});

describe("moving the front card", () => {
  it.each(TABLES)("keeps it on a %d by %d table, however far it is dragged", (width, height) => {
    const layout = getRuleCardLayout(width, height);
    const poses = [-5000, -200, -60, 0, 60, 200, 5000].map((x) => getDragPose(layout, width, x));
    expect([...poses, getAsidePose(layout, width, 1), getAsidePose(layout, width, -1)].every((pose) => isInside(pose, layout, width, height))).toBe(true);
  });

  it("follows a small drag exactly", () => {
    expect(getDragPose(getRuleCardLayout(390, 480), 390, 12).x).toBe(12);
  });
});
