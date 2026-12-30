// Tests for the layout of the choosing screen.
import { describe, expect, it } from "vitest";
import { findPocket, getDealLayout, getKeptPose, getPickLayout } from "./pick-layout";

const SCREENS = [["a small phone", 320, 568], ["a phone", 390, 760], ["a desktop", 1440, 860]] as const;

describe("getPickLayout", () => {
  it.each(SCREENS)("keeps every card on the screen on %s", (_, width, height) => {
    const { places, cardWidth } = getPickLayout(width, height, 10, 2);
    expect(Math.max(...places.map(({ x }) => Math.abs(x) + cardWidth / 2))).toBeLessThanOrEqual(width / 2);
  });

  it.each(SCREENS)("keeps the pockets clear of the cards on %s", (_, width, height) => {
    const { places, pockets, cardHeight } = getPickLayout(width, height, 10, 2);
    const lowestCard = Math.max(...places.map(({ y }) => y)) + cardHeight / 2;
    expect(pockets[0].y - cardHeight / 2).toBeGreaterThanOrEqual(lowestCard);
  });

  it("puts a single pocket in the middle", () => {
    expect(getPickLayout(390, 760, 10, 1).pockets.map(({ x }) => x)).toEqual([0]);
  });
});

describe("getDealLayout", () => {
  it.each(SCREENS)("keeps every card on the screen on %s", (_, width, height) => {
    const { places, cardWidth } = getDealLayout(width, height, 8);
    expect(Math.max(...places.map(({ x }) => Math.abs(x) + cardWidth / 2))).toBeLessThanOrEqual(width / 2);
  });

  it.each(SCREENS)("keeps the cards clear of the button on %s", (_, width, height) => {
    const { places, cardWidth } = getDealLayout(width, height, 8);
    expect(Math.max(...places.map(({ y }) => y)) + cardWidth * 0.7).toBeLessThanOrEqual(height / 2 - 96);
  });

  it("makes cards on a phone at least a quarter of its width", () => {
    expect(getDealLayout(390, 760, 8).cardWidth).toBeGreaterThan(390 / 4);
  });
});

describe("findPocket", () => {
  const layout = getPickLayout(390, 760, 10, 2);

  it("finds the pocket under a card", () => {
    expect(findPocket(layout, { x: layout.pockets[1].x + 5, y: layout.pockets[1].y - 5 })).toBe(1);
  });

  it("returns -1 away from the pockets", () => {
    expect(findPocket(layout, layout.places[0])).toBe(-1);
  });
});

describe("getKeptPose", () => {
  // The choosing screen and the deck draw cards at different widths, and the player should see no jump between them.
  it("shows cards at one size whatever width they are drawn at", () => {
    expect(getKeptPose(0, 2, 1440, 130).scale * 130).toBeCloseTo(getKeptPose(0, 2, 1440, 440).scale * 440);
  });
});
