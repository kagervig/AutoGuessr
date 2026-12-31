// Where the rule cards sit. Every pose keeps the whole card, turned corners included, inside the table.

export interface CardPose {
  x: number;
  y: number;
  rotate: number;
  scale: number;
}

export interface RuleCardLayout {
  cardWidth: number;
  cardHeight: number;
  /** Every card is readable at once, so there is nothing to page through. */
  isSpread: boolean;
  /** By place in the pile, front first. In a spread, by card. */
  poses: CardPose[];
}

const CARD_COUNT = 4;
const CARD_RATIO = 1.36;
const SPREAD_MIN_WIDTH = 960;
const SPREAD_GAP = 22;
const LARGEST_CARD = { pile: 300, spread: 262 };
const SMALLEST_CARD = 180;
const EDGE = 6;

const PILE: CardPose[] = [
  { x: 0, y: 9, rotate: -1, scale: 1 },
  { x: 5, y: 3, rotate: 2.5, scale: 1 },
  { x: 8, y: -4, rotate: -2.5, scale: 1 },
  { x: 10, y: -10, rotate: 4, scale: 1 },
];
const SPREAD_TURNS = [-3, 1.5, -1.5, 3];
const ASIDE = { scale: 0.8, rotate: 9, lift: -14 };

export function getRuleCardLayout(width: number, height: number): RuleCardLayout {
  const isSpread = width >= SPREAD_MIN_WIDTH;
  const largest = isSpread ? LARGEST_CARD.spread : LARGEST_CARD.pile;
  for (let cardWidth = largest; cardWidth > SMALLEST_CARD; cardWidth--) {
    const layout = build(cardWidth, isSpread);
    if (layout.poses.every((pose) => fits(pose, layout, width, height))) return layout;
  }
  return build(SMALLEST_CARD, isSpread);
}

/** Beside the pile, on the way to the back of it. `direction` is -1 for left and 1 for right. */
export function getAsidePose(layout: RuleCardLayout, width: number, direction: number): CardPose {
  const pose = { x: 0, y: ASIDE.lift, rotate: ASIDE.rotate * direction, scale: ASIDE.scale };
  return { ...pose, x: direction * getSidewaysRoom(pose, layout, width) };
}

/** The front card under a finger: it follows, but stops at the edge of the screen. */
export function getDragPose(layout: RuleCardLayout, width: number, dragX: number): CardPose {
  const front = layout.poses[0];
  const pose = { ...front, rotate: Math.max(-6, Math.min(6, dragX / 20)) };
  const room = getSidewaysRoom(pose, layout, width);
  return { ...pose, x: Math.max(-room, Math.min(room, dragX)) };
}

export function getCorners({ x, y, rotate, scale }: CardPose, { cardWidth, cardHeight }: RuleCardLayout) {
  const angle = (rotate * Math.PI) / 180;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, end]) => {
    const across = (side * cardWidth * scale) / 2;
    const down = (end * cardHeight * scale) / 2;
    return { x: x + across * Math.cos(angle) - down * Math.sin(angle), y: y + across * Math.sin(angle) + down * Math.cos(angle) };
  });
}

function build(cardWidth: number, isSpread: boolean): RuleCardLayout {
  const poses = isSpread
    ? SPREAD_TURNS.map((rotate, i) => ({ x: (i - (CARD_COUNT - 1) / 2) * (cardWidth + SPREAD_GAP), y: 0, rotate, scale: 1 }))
    : PILE;
  return { cardWidth, cardHeight: Math.round(cardWidth * CARD_RATIO), isSpread, poses };
}

function fits(pose: CardPose, layout: RuleCardLayout, width: number, height: number): boolean {
  return getCorners(pose, layout).every(({ x, y }) => Math.abs(x) <= width / 2 - EDGE && Math.abs(y) <= height / 2 - EDGE);
}

function getSidewaysRoom(pose: CardPose, layout: RuleCardLayout, width: number): number {
  const reach = Math.max(...getCorners({ ...pose, x: 0 }, layout).map(({ x }) => Math.abs(x)));
  return Math.max(0, width / 2 - EDGE - reach);
}
