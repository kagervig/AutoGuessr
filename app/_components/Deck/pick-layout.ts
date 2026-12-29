// Works out where cards and pockets go on the screen where a player chooses which cards to keep.
import type { Room } from "../DailyPack/card-body";
import { CARD_RATIO } from "../DailyPack/layout";

const WIDE_SCREEN = 760;
const MAX_TABLE_WIDTH = 1000;
const FOOTER_HEIGHT = 96;
const POCKET_GAP = 28;
const POCKET_SHARE = 1.12;
const TABLE_MARGIN = 28;
const DROP_REACH_X = 0.7;
const DROP_REACH_Y = 0.6;
/** How much of the screen's width each kept card takes once it is on its way to the deck. */
const KEPT_CARD_SHARE = 0.4;
const MAX_KEPT_WIDTH = 260;

/** Pixels from the middle of the screen. */
export interface Spot {
  x: number;
  y: number;
}

export interface PickLayout {
  cardWidth: number;
  cardHeight: number;
  places: Spot[];
  pockets: Spot[];
  /** Below the screen, where cards wait before they are dealt. */
  offscreenY: number;
}

export function getPickLayout(width: number, height: number, cardCount: number, pickCount: number): PickLayout {
  const isWide = width >= WIDE_SCREEN;
  const columns = isWide ? 5 : 4;
  const gap = isWide ? 16 : 9;
  const top = isWide ? 132 : 104;
  const rows = Math.ceil(cardCount / columns);
  const roomHeight = (height - top - FOOTER_HEIGHT - gap * (rows + 1) - 20) / (rows + POCKET_SHARE);
  const roomWidth = (Math.min(width, MAX_TABLE_WIDTH) - TABLE_MARGIN - gap * (columns - 1)) / columns;
  const cardHeight = Math.max(0, Math.min(roomHeight, roomWidth * CARD_RATIO));
  const cardWidth = cardHeight / CARD_RATIO;

  const places = Array.from({ length: cardCount }, (_, i) => {
    const row = Math.floor(i / columns);
    const cardsInRow = Math.min(columns, cardCount - row * columns);
    return {
      x: ((i % columns) - (cardsInRow - 1) / 2) * (cardWidth + gap),
      y: -height / 2 + top + cardHeight / 2 + row * (cardHeight + gap),
    };
  });
  const pocketY = height / 2 - FOOTER_HEIGHT - cardHeight * 0.52 - 8;
  const pockets = Array.from({ length: pickCount }, (_, i) => ({
    x: (i - (pickCount - 1) / 2) * (cardWidth + POCKET_GAP),
    y: pocketY,
  }));
  return { cardWidth, cardHeight, places, pockets, offscreenY: height / 2 + cardHeight };
}

/** The pocket a card let go at this spot falls into, or -1. */
export function findPocket({ pockets, cardWidth, cardHeight }: PickLayout, spot: Spot): number {
  return pockets.findIndex(
    ({ x, y }) => Math.abs(spot.x - x) < cardWidth * DROP_REACH_X && Math.abs(spot.y - y) < cardHeight * DROP_REACH_Y,
  );
}

/** Where kept cards gather in the middle of the screen. The deck page starts them from the same place. */
export function getKeptPose(index: number, count: number, screenWidth: number, cardWidth: number) {
  const scale = Math.min(MAX_KEPT_WIDTH, screenWidth * KEPT_CARD_SHARE) / cardWidth;
  const side = index - (count - 1) / 2;
  return { x: side * cardWidth * scale * 1.12, y: -10, scale, rotateX: 0, rotateY: 0, rotateZ: side * 10 };
}

export function getTableRoom(width: number, height: number): Room {
  return { x: width / 2, y: height / 2 };
}
