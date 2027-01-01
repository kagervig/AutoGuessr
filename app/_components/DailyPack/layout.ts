// Sizes and resting places for the cards, worked out from the space on screen.
import { clamp } from "./motion";
import { DESIGN_WIDTH } from "./draw-card";
import { toPose } from "./card-body";
import type { Pose, Room } from "./card-body";

export const CARD_RATIO = 1.4;
const WRAPPER_RATIO = 1.42;
const MAX_COLUMN_WIDTH = 460;
// Wider than a phone, the column grows with the cards. Taller than a laptop, the answers grow too.
const WIDE = { from: 600, columnWidth: 800 };
const TALL_FROM = 900; // DailyPack.module.css matches it.
const DECK_SHARE = 0.74;
const PROGRESS_HEIGHT = 58;
const ANSWERS_HEIGHT = 230;
const ROOMY_ANSWERS_HEIGHT = 290;
const FOOTER_HEIGHT = 96;
const VISIBLE_DEPTH = 5;
const EDGE_GAP = 6;
const MIN_ROOM = 12;

export interface TableLayout {
  width: number;
  height: number;
  /** How wide the page's content runs: progress, answers and buttons. */
  columnWidth: number;
  /** Cards are drawn at this width, their full-screen size, and scaled down from it so they stay sharp. */
  cardWidth: number;
  deckScale: number;
  deckY: number;
  zoomY: number;
  fanScale: number;
  fanSpread: number;
  wrapper: { width: number; height: number; y: number };
}

export function getTableLayout(width: number, height: number, cardCount: number): TableLayout {
  const isWide = width >= WIDE.from;
  const column = Math.min(isWide ? WIDE.columnWidth : MAX_COLUMN_WIDTH, width);
  const answersHeight = isWide && height >= TALL_FROM ? ROOMY_ANSWERS_HEIGHT : ANSWERS_HEIGHT;
  const cardWidth = Math.round(Math.min(column * 0.93, (height - FOOTER_HEIGHT) / CARD_RATIO));
  const deckWidth = Math.round(
    Math.max(170, Math.min(column * DECK_SHARE, (height - PROGRESS_HEIGHT - answersHeight) / CARD_RATIO)),
  );
  const fanWidth = Math.min(deckWidth * 0.6, column * 0.37);
  const wrapperWidth = Math.round(Math.min(252, column * 0.66, (height - 250) / WRAPPER_RATIO));
  return {
    width,
    height,
    // The answers stay about as wide as a zoomed card, and no narrower than on a large phone
    columnWidth: Math.max(Math.min(MAX_COLUMN_WIDTH, width), Math.min(column, Math.round(deckWidth / DECK_SHARE))),
    cardWidth,
    deckScale: deckWidth / cardWidth,
    deckY: Math.round(-height / 2 + PROGRESS_HEIGHT + (deckWidth * CARD_RATIO) / 2),
    zoomY: Math.round(-height / 2 + MIN_ROOM + (cardWidth * CARD_RATIO) / 2),
    fanScale: fanWidth / cardWidth,
    fanSpread: Math.min(27, (column - fanWidth * WRAPPER_RATIO - 8) / Math.max(1, cardCount - 1)),
    wrapper: {
      width: wrapperWidth,
      height: Math.round(wrapperWidth * WRAPPER_RATIO),
      y: -Math.round(height * 0.03),
    },
  };
}

/** Where a card sits in the deck. Depth 0 is the front card. */
export function getDeckPose(layout: TableLayout, depth: number): Omit<Pose, "rotateY"> {
  const visibleDepth = Math.min(depth, VISIBLE_DEPTH);
  return {
    x: 0,
    y: layout.deckY - visibleDepth * 4,
    scale: layout.deckScale * (1 - visibleDepth * 0.016),
    rotateX: 0,
    rotateZ: depth ? Math.sin(depth * 7) * 0.9 : 0,
  };
}

export function getZoomPose(layout: TableLayout): Pose {
  return toPose({ y: layout.zoomY });
}

export function getFanPose(layout: TableLayout, position: number, cardCount: number): Omit<Pose, "rotateY"> {
  const fromMiddle = position - (cardCount - 1) / 2;
  return {
    x: -fromMiddle * layout.fanSpread,
    y: layout.wrapper.y + Math.abs(fromMiddle) ** 1.7 * 3.2 - 12,
    scale: layout.fanScale,
    rotateX: 0,
    rotateZ: fromMiddle * -4.4,
  };
}

/** Keeps a card of this scale on the screen. A card larger than the screen may move as far as it overhangs. */
export function getRoom(layout: TableLayout, scale: number): Room {
  const width = layout.cardWidth * scale;
  const height = width * CARD_RATIO;
  return {
    x: Math.max(MIN_ROOM, Math.abs(layout.width - width) / 2 - EDGE_GAP),
    y: Math.max(MIN_ROOM, Math.abs(layout.height - height) / 2 - EDGE_GAP),
  };
}

/** Keeps a card that the page centers on the screen. */
export function getScreenRoom(card: HTMLElement): Room {
  return {
    x: Math.max(0, (window.innerWidth - card.offsetWidth) / 2),
    y: Math.max(0, (window.innerHeight - card.offsetHeight) / 2),
  };
}

/** Eases a dragged distance towards its limit, so the card slows near the edge instead of stopping dead. */
export function softenEdge(distance: number, limit: number): number {
  const free = limit * 0.7;
  const size = Math.abs(distance);
  if (size < free) return distance;
  return Math.sign(distance) * (free + (limit - free) * (1 - Math.exp((free - size) / (limit - free))));
}

/** Where light falls on a card, as percentages across and down, and how bright it is. */
export function getGlare(body: { pose: Pose; velocity: Pose }): { x: number; y: number; strength: number } {
  const { pose, velocity } = body;
  const turn = ((((pose.rotateY + 180) % 360) + 360) % 360) - 180;
  return {
    x: 100 - clamp(50 + turn * 1.5 + pose.x * 0.14, -20, 120),
    y: clamp(50 - pose.rotateX * 1.7 + pose.y * 0.14, -20, 120),
    strength: clamp(0.18 + (Math.abs(turn) + Math.abs(pose.rotateX)) / 34 + Math.hypot(velocity.x, velocity.y) / 2600),
  };
}

/** Gives the styles the sizes that the cards and the wrapper are drawn at. */
export function setLayoutVariables(root: HTMLElement, { cardWidth, columnWidth, wrapper }: TableLayout): void {
  root.style.setProperty("--column-width", `${columnWidth}px`);
  root.style.setProperty("--card-width", `${cardWidth}px`);
  root.style.setProperty("--design-scale", String(cardWidth / DESIGN_WIDTH));
  root.style.setProperty("--wrapper-width", `${wrapper.width}px`);
  root.style.setProperty("--wrapper-height", `${wrapper.height}px`);
  root.style.setProperty("--wrapper-y", `${wrapper.y}px`);
}
