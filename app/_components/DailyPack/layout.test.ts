// Tests for card sizes and resting places on different screens.
import { describe, it, expect } from "vitest";
import { CARD_RATIO, getDeckPose, getFanPose, getRoom, getTableLayout, softenEdge } from "./layout";

const CARD_COUNT = 10;
const SCREENS = [
  ["a small phone", 320, 560],
  ["a phone", 390, 730],
  ["a desktop", 1440, 850],
] as const;

describe.each(SCREENS)("the table on %s", (_name, width, height) => {
  const layout = getTableLayout(width, height, CARD_COUNT);

  it("fits a zoomed card on the screen", () => {
    expect(layout.zoomY + (layout.cardWidth * CARD_RATIO) / 2).toBeLessThanOrEqual(height / 2);
  });

  it("fits every fanned card on the screen", () => {
    const reach = Array.from({ length: CARD_COUNT }, (_, i) => {
      const { x, scale } = getFanPose(layout, i, CARD_COUNT);
      return Math.abs(x) + (layout.cardWidth * scale) / 2;
    });
    expect(Math.max(...reach)).toBeLessThanOrEqual(width / 2);
  });

  it("keeps the deck where a dragged card can return to it", () => {
    expect(Math.abs(getDeckPose(layout, 0).y)).toBeLessThanOrEqual(getRoom(layout, layout.deckScale).y);
  });

  it("leaves a dragged card wholly on the screen", () => {
    const room = getRoom(layout, layout.deckScale);
    expect(room.x + (layout.cardWidth * layout.deckScale) / 2).toBeLessThanOrEqual(width / 2);
  });
});

describe("on a roomy screen", () => {
  const deckWidth = (width: number, height: number) => {
    const { cardWidth, deckScale } = getTableLayout(width, height, CARD_COUNT);
    return cardWidth * deckScale;
  };

  it("draws the deck much larger than on a phone", () => {
    expect(deckWidth(1440, 1200)).toBeGreaterThan(500);
    expect(deckWidth(390, 730)).toBeLessThan(300);
  });

  it("widens the answers along with the cards", () => {
    expect(getTableLayout(1440, 1200, CARD_COUNT).columnWidth).toBeGreaterThan(600);
    expect(getTableLayout(390, 730, CARD_COUNT).columnWidth).toBe(390);
  });

  it("leaves little empty space between the card and the answers", () => {
    const height = 1100;
    expect(height - deckWidth(900, height) * CARD_RATIO).toBeLessThan(420);
  });

  it("keeps room for the larger answers below the card", () => {
    const height = 950;
    expect(height - deckWidth(1440, height) * CARD_RATIO).toBeGreaterThanOrEqual(340);
  });

  it("does not shrink the card on a laptop to make the answers bigger", () => {
    expect(deckWidth(1440, 800)).toBeGreaterThan(340);
  });
});

describe("getFanPose", () => {
  it("handles a single card", () => {
    const layout = getTableLayout(390, 730, 1);
    expect(getFanPose(layout, 0, 1).x).toBeCloseTo(0);
  });
});

describe("softenEdge", () => {
  it("follows the finger exactly near the middle", () => {
    expect(softenEdge(50, 100)).toBe(50);
  });

  it("never reaches the limit", () => {
    expect(softenEdge(-130, 100)).toBeGreaterThan(-100);
  });
});
