// Timings, springs and small animation helpers for the Daily Pack. Every duration lives here.

interface Timing {
  ms: number;
  /** 0 settles without overshooting; values near 1 keep bouncing. */
  bounce?: number;
}

export const TIMINGS = {
  wrapperLeaves: { ms: 950 },
  fan: { ms: 700, bounce: 0.2 },
  fanStays: { ms: 900 },
  gather: { ms: 560, bounce: 0.08 },
  flip: { ms: 800, bounce: 0.18 },
  fill: { ms: 700 },
  beat: { ms: 350 },
  zoom: { ms: 800, bounce: 0.16 },
  shuffleOut: { ms: 600, bounce: 0.08 },
  shuffleIn: { ms: 750, bounce: 0.1 },
  stepUp: { ms: 520, bounce: 0.15 },
  home: { ms: 650, bounce: 0.35 },
} satisfies Record<string, Timing>;

export type TimingName = keyof typeof TIMINGS;

export interface Spring {
  stiffness: number;
  damping: number;
}

const CALM_SPEED = 0.6;
const FALLBACK_FACTOR = 3;
const FALLBACK_EXTRA_MS = 1500;

/** Calm motion is shorter, with no bounce or spin. It still plays: nothing is skipped. */
export function prefersCalmMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

export function toMs(name: TimingName, isCalm: boolean, share = 1): number {
  return TIMINGS[name].ms * share * (isCalm ? CALM_SPEED : 1);
}

export function toSpring(name: TimingName, isCalm: boolean): Spring {
  const timing: Timing = TIMINGS[name];
  const seconds = toMs(name, isCalm) / 1000;
  const bounce = isCalm ? 0 : (timing.bounce ?? 0);
  return { stiffness: ((2 * Math.PI) / seconds) ** 2, damping: ((1 - bounce) * 4 * Math.PI) / seconds };
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
}

/** Calls `onStep` with a value running from 0 to 1. */
export function tween(ms: number, onStep: (t: number) => void, ease = (t: number) => t): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    function step() {
      const t = clamp((performance.now() - start) / Math.max(1, ms));
      onStep(ease(t));
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    }
    requestAnimationFrame(step);
  });
}

/**
 * Plays keyframes and leaves the element in the last one.
 * Waits for the animation itself: the clock is a last resort for browsers that never report the end,
 * because a clock that runs out first cuts the motion short.
 */
export async function playKeyframes(
  element: HTMLElement,
  frames: Keyframe[],
  options: { ms: number; easing?: string; delay?: number },
): Promise<void> {
  const { ms, easing = "ease-in", delay = 0 } = options;
  const finalStyle = { ...frames[frames.length - 1] };
  delete finalStyle.offset;
  delete finalStyle.easing;
  if (typeof element.animate === "function") {
    const animation = element.animate(frames, { duration: ms, easing, delay, fill: "both" });
    const ended = new Promise<void>((resolve) => {
      animation.onfinish = () => resolve();
      animation.oncancel = () => resolve();
    });
    await Promise.race([ended, wait(ms * FALLBACK_FACTOR + delay + FALLBACK_EXTRA_MS)]);
    Object.assign(element.style, finalStyle);
    animation.cancel();
    return;
  }
  Object.assign(element.style, finalStyle);
}
