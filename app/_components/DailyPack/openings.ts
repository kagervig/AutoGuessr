// The five animations that open the sealed pack, each played by one press: tear, peel, slice, lights and pull.
import { clamp, easeInOut, lerp, playKeyframes, toMs, tween, wait } from "./motion";
import type { Deck } from "./deck";
import styles from "./DailyPack.module.css";

export type OpeningName = "tear" | "peel" | "slice" | "lights" | "pull";

/** The wrapper's pieces: its front, the printed layer on that front, and its back behind the cards. */
export interface WrapperParts {
  front: HTMLElement;
  print: HTMLElement;
  back: HTMLElement;
}

export interface Opening {
  /** Resolves when every piece of the wrapper has left the screen. */
  finished: Promise<void>;
  /** Starts the animation. Pressing again does nothing. */
  open: () => void;
  dispose: () => void;
}

type Point = [number, number];

const OPEN_MS = 300;
const LAMP_COUNT = 5;
const LAMP_MS = 140;
const LAMPS_OUT_MS = 260;
const LAMPS_GAP = 66;
const FLASH_MS = 480;

const TEAR_STRIPS = 14;
const TEAR_LINE = 15;
const PEEL_START = 34;

const SHARD_CENTRE: Point = [48, 46];
const SHARD_CORNERS: Point[] = [
  [0, 0], [34, 0], [68, 0], [100, 0], [100, 38], [100, 72],
  [100, 100], [62, 100], [30, 100], [0, 100], [0, 66], [0, 30],
];

export function pickOpening(): OpeningName {
  const names = Object.keys(OPENINGS) as OpeningName[];
  return names[Math.floor(Math.random() * names.length)];
}

export function startOpening(name: OpeningName, parts: WrapperParts, deck: Deck): Opening {
  const wrapper = new Wrapper(parts, deck);
  let isOpening = false;
  let resolveFinished: () => void;
  const finished = new Promise<void>((resolve) => { resolveFinished = resolve; });

  function open() {
    if (isOpening) return;
    isOpening = true;
    OPENINGS[name](wrapper).then(resolveFinished);
  }
  return { finished, open, dispose: () => wrapper.dispose() };
}

class Wrapper {
  readonly front: HTMLElement;
  readonly print: HTMLElement;
  readonly back: HTMLElement;
  private cleanups: (() => void)[] = [];

  constructor(parts: WrapperParts, readonly deck: Deck) {
    this.front = parts.front;
    this.print = parts.print;
    this.back = parts.back;
    this.cleanups.push(() => {
      for (const element of [this.front, this.print, this.back]) element.style.cssText = "";
      this.front.classList.remove(styles.openTop, styles.shake);
    });
  }

  get width() { return this.deck.layout.wrapper.width; }
  get height() { return this.deck.layout.wrapper.height; }
  /** Far enough to be off the screen in any direction. */
  get offscreen() { return Math.max(this.deck.layout.width, this.deck.layout.height) * 1.15; }

  leaveMs(share: number) {
    return toMs("wrapperLeaves", this.deck.isCalm, share);
  }

  onDispose(cleanup: () => void) {
    this.cleanups.push(cleanup);
  }

  dispose() {
    this.cleanups.forEach((cleanup) => cleanup());
  }

  add(className: string, parent: HTMLElement = this.front): HTMLElement {
    const element = document.createElement("div");
    element.className = className;
    parent.append(element);
    this.onDispose(() => element.remove());
    return element;
  }

  /** A copy of the printed front, cut to a shape. */
  addPiece(clipPath: string): HTMLElement {
    const piece = this.print.cloneNode(true) as HTMLElement;
    piece.style.cssText = "";
    piece.style.clipPath = clipPath;
    this.front.append(piece);
    this.onDispose(() => piece.remove());
    return piece;
  }

  /** Sends a piece off the screen. Calm motion fades it where it is. */
  fly(piece: HTMLElement, frames: Keyframe[], ms: number, easing = "ease-in"): Promise<void> {
    return playKeyframes(piece, this.deck.isCalm ? [{ opacity: 1 }, { opacity: 0 }] : frames, { ms, easing });
  }

  async fall(share: number, turn: number): Promise<void> {
    const distance = this.deck.layout.height + this.height;
    const frames: Keyframe[] = [
      { transform: "none" },
      { transform: "translateY(-10px)", offset: 0.16, easing: "ease-in" },
      { transform: `translateY(${distance}px) rotate(${turn}deg)` },
    ];
    await Promise.all([this.back, this.front].map((side) => this.fly(side, frames, this.leaveMs(share), "linear")));
  }
}

function jagged(count: number, toPoint: (share: number, isTooth: boolean) => string): string {
  return Array.from({ length: count + 1 }, (_, i) => toPoint(i / count, i % 2 === 1)).join(",");
}

/** The part of a shape on one side of the diagonal line x + y = `line`. */
function cutDiagonally(shape: Point[], line: number, side: "above" | "below"): Point[] {
  const isKept = (distance: number) => (side === "above" ? distance >= 0 : distance <= 0);
  return shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length];
    const fromA = line - a[0] - a[1];
    const fromB = line - b[0] - b[1];
    const kept: Point[] = isKept(fromA) ? [a] : [];
    if (isKept(fromA) !== isKept(fromB)) {
      const share = fromA / (fromA - fromB);
      kept.push([lerp(a[0], b[0], share), lerp(a[1], b[1], share)]);
    }
    return kept;
  });
}

function toPolygon(shape: Point[]): string {
  if (shape.length < 3) return "polygon(0 0,0 0,0 0)";
  return `polygon(${shape.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;
}

async function openByTearing(wrapper: Wrapper) {
  const { print, deck } = wrapper;
  const edge = jagged(24, (share, isTooth) => `${share * 100}% ${TEAR_LINE + (isTooth ? 1.1 : -0.4)}%`);
  print.style.clipPath = `polygon(${edge},100% 100%,0 100%)`;
  const strips = Array.from({ length: TEAR_STRIPS }, (_, i) => {
    const left = (i * 100) / TEAR_STRIPS;
    const right = 100 - ((i + 1) * 100) / TEAR_STRIPS - 0.3;
    const strip = wrapper.addPiece(`inset(0 ${right}% ${100 - TEAR_LINE}% ${left}%)`);
    strip.style.transformOrigin = `${((i + 1) * 100) / TEAR_STRIPS}% ${TEAR_LINE}%`;
    return strip;
  });

  function curl(progress: number) {
    strips.forEach((strip, i) => {
      const lift = clamp(progress * TEAR_STRIPS - i, 0, 6);
      strip.style.transform = lift ? `translateY(${-lift * lift * 1.2}px) rotate(${-lift * 5}deg)` : "";
    });
  }

  await tween(OPEN_MS, (progress) => curl(progress * 1.2));
  const { offscreen } = wrapper;
  const stripsLeave = strips.map((strip, i) =>
    wrapper.fly(
      strip,
      [
        { transform: strip.style.transform || "none" },
        { transform: `translate(${offscreen * 0.5 + i * 5}px,${-offscreen * 0.9 - i * 6}px) rotate(${90 + i * 9}deg)` },
      ],
      wrapper.leaveMs(0.8),
    ),
  );
  await wait(180);
  deck.riseInWrapper(26);
  await Promise.all([...stripsLeave, wrapper.fall(1, 5)]);
}

async function openByPeeling(wrapper: Wrapper) {
  const { print, deck } = wrapper;
  const flap = wrapper.add(styles.flap);

  function fold(depth: number) {
    const { width, height } = wrapper;
    const line = width + height - depth;
    const sheet: Point[] = [[0, 0], [width, 0], [width, height], [0, height]];
    const folded = cutDiagonally(sheet, line, "below").map(([x, y]): Point => [
      clamp(line - y, -width, width),
      clamp(line - x, -height, height),
    ]);
    print.style.clipPath = depth <= 1 ? "none" : toPolygon(cutDiagonally(sheet, line, "above"));
    flap.style.clipPath = toPolygon(folded);
    flap.style.opacity = depth > 2 ? "1" : "0";
  }

  deck.riseInWrapper(10);
  await tween(OPEN_MS + wrapper.leaveMs(0.6), (t) => fold(lerp(PEEL_START, wrapper.width + wrapper.height, t)), easeInOut);
  print.style.opacity = "0";
  const distance = -wrapper.offscreen * 0.8;
  const flapLeaves = wrapper.fly(
    flap,
    [{ transform: "none" }, { transform: `translate(${distance}px,${distance}px) rotate(-50deg)` }],
    wrapper.leaveMs(0.75),
  );
  await Promise.all([flapLeaves, wrapper.fall(0.9, -4)]);
}

async function openBySlicing(wrapper: Wrapper) {
  const { print, deck } = wrapper;
  const slit = wrapper.add(styles.slit);

  await tween(OPEN_MS, (progress) => { slit.style.height = `${Math.min(1, progress) * 100}%`; });
  slit.style.opacity = "0";
  const edge = jagged(20, (share, isTooth) => `${50 + (isTooth ? 0.9 : -0.9)}% ${100 * share}%`);
  const left = wrapper.addPiece(`polygon(0 0,${edge},0 100%)`);
  const right = wrapper.addPiece(`polygon(100% 0,${edge},100% 100%)`);
  left.style.transformOrigin = "0 100%";
  right.style.transformOrigin = "100% 100%";
  print.style.opacity = "0";
  deck.riseInWrapper(14);
  const { offscreen } = wrapper;
  const halvesLeave = [left, right].map((half, i) => {
    const side = i === 0 ? -1 : 1;
    return wrapper.fly(
      half,
      [
        { transform: "none" },
        { transform: `translateX(${side * 26}px) rotate(${side * 9}deg)`, offset: 0.38, easing: "ease-in" },
        { transform: `translate(${side * offscreen}px,${offscreen * 0.3}px) rotate(${side * 52}deg)` },
      ],
      wrapper.leaveMs(1.2),
      "linear",
    );
  });
  await wait(wrapper.leaveMs(0.4));
  await Promise.all([...halvesLeave, wrapper.fall(0.8, 0)]);
}

async function openWithLights(wrapper: Wrapper) {
  const { front, print, back, deck } = wrapper;
  const table = front.parentElement ?? front;
  const lampRow = wrapper.add(styles.lamps, table);
  lampRow.style.marginTop = `${deck.layout.wrapper.y - wrapper.height / 2 - LAMPS_GAP}px`;
  const lamps = Array.from({ length: LAMP_COUNT }, () => lampRow.appendChild(document.createElement("i")));

  if (!deck.isCalm) front.classList.add(styles.shake);
  for (const lamp of lamps) {
    lamp.className = styles.lit;
    await wait(LAMP_MS);
  }
  front.classList.remove(styles.shake);
  await wait(LAMPS_OUT_MS);
  lamps.forEach((lamp) => { lamp.className = ""; });
  if (!deck.isCalm) {
    playKeyframes(wrapper.add(styles.flash, table), [{ opacity: 0.85 }, { opacity: 0 }], { ms: FLASH_MS, easing: "ease-out" });
  }
  back.style.opacity = "0";
  deck.burstInWrapper();
  const { offscreen } = wrapper;
  const shardsLeave = SHARD_CORNERS.map((a, i) => {
    const b = SHARD_CORNERS[(i + 1) % SHARD_CORNERS.length];
    const shard = wrapper.addPiece(
      `polygon(${[SHARD_CENTRE, a, b].map(([x, y]) => `${x}% ${y}%`).join(",")})`,
    );
    const x = (a[0] + b[0]) / 2 - SHARD_CENTRE[0];
    const y = (a[1] + b[1]) / 2 - SHARD_CENTRE[1];
    const reach = offscreen / Math.hypot(x, y);
    const turn = (i % 2 ? 1 : -1) * (120 + i * 14);
    return wrapper.fly(
      shard,
      [{ transform: "none" }, { transform: `translate(${x * reach}px,${y * reach}px) rotate(${turn}deg)` }],
      wrapper.leaveMs(1.1) + (i % 3) * 90,
      "cubic-bezier(.2,.5,.6,1)",
    );
  });
  print.style.opacity = "0";
  lampRow.style.opacity = "0";
  await Promise.all(shardsLeave);
}

async function openByPulling(wrapper: Wrapper) {
  const { front, deck } = wrapper;
  front.classList.add(styles.openTop);

  await tween(OPEN_MS, (progress) => deck.liftFromWrapper(wrapper.height * (0.09 + progress * 0.72)), easeInOut);
  deck.liftFromWrapper(wrapper.height * 1.02);
  await wait(300);
  const wrapperFalls = wrapper.fall(1, 8);
  await wait(wrapper.leaveMs(0.35));
  deck.liftFromWrapper(0);
  await wrapperFalls;
}

const OPENINGS: Record<OpeningName, (wrapper: Wrapper) => Promise<void>> = {
  tear: openByTearing,
  peel: openByPeeling,
  slice: openBySlicing,
  lights: openWithLights,
  pull: openByPulling,
};
