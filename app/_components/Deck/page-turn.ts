// The sums behind turning the binder's pages, and how a turning page is drawn.
import { clamp } from "../DailyPack/motion";

const MOST_LEAVES = 4;
const HALF_TURN = 180;
const SHADE_STRENGTH = 0.45;
const FADE_FROM = 0.8;
const TOP_LAYER = 30;

export interface PageTurn {
  from: number;
  to: number;
}

/** The first page of the pair that holds this page. */
export function toSpread(page: number, step: number): number {
  return page - (page % step);
}

export function clampSpread(page: number, pageCount: number, step: number): number {
  return clamp(toSpread(Math.max(0, page), step), 0, toSpread(Math.max(0, pageCount - 1), step));
}

/** Turning many pages at once shows a few leaves, not every one. */
export function countLeaves({ from, to }: PageTurn, step: number): number {
  return Math.min(MOST_LEAVES, Math.abs(to - from) / step);
}

/** Which pages lie still under the turning ones, and which are on the front and back of each leaf. Null is blank paper. */
export function getTurnPages(turn: PageTurn, step: number) {
  const first = Math.min(turn.from, turn.to);
  const last = Math.max(turn.from, turn.to);
  const isPair = step === 2;
  const leafCount = countLeaves(turn, step);
  return {
    under: isPair ? [first, last + 1] : [last],
    leaves: Array.from({ length: leafCount }, (_, i) => ({
      front: i === 0 ? (isPair ? first + 1 : first) : null,
      back: i === leafCount - 1 && isPair ? last : null,
    })),
  };
}

/** Draws a leaf. A share of 0 lies on the right, and 1 is turned over to the left. */
export function drawLeaf(leaf: HTMLElement, share: number, { index, isForward, isPair }: {
  index: number; isForward: boolean; isPair: boolean;
}) {
  const isOver = share > 0.5;
  leaf.style.transform = `perspective(1800px) rotateY(${-HALF_TURN * share}deg)`;
  leaf.dataset.side = isOver ? "back" : "front";
  leaf.style.setProperty("--shade", String(Math.sin(share * Math.PI) * SHADE_STRENGTH));
  // Alone on a phone, a turned page has nowhere to land, so it fades out.
  leaf.style.opacity = isPair || share <= FADE_FROM ? "1" : String((1 - share) / (1 - FADE_FROM));
  // On the right the first leaf is on top, and on the left the last one is.
  leaf.style.zIndex = String(TOP_LAYER + (isOver ? index : -index) + (isOver === isForward ? MOST_LEAVES : 0));
}
